/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Backup and move data: save everything as one file, restore one, the daily backups, and moving to a new family. */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;
const { S, ago, cap, href, pick, plural, row, setup, top } = App.ps;

/* ---------- Backup and move data ---------- */
/* save everything as one .json file (Downloads in the Android app); resolves the number of rows */
const saveBackup = async tag => {
  const data = await App.api.get('/api/export');
  const name = 'rupeace-' + (tag || 'backup') + '-' + App.today() + '.json', text = JSON.stringify(data, null, 1);
  if (!(window.RuPeaceAndroid && window.RuPeaceAndroid.saveText(name, text))) {   // the Android app saves through its own bridge
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  if (App.guide) App.guide.mark('backup');
  return Object.values(data.tables || {}).reduce((n, t) => n + (t ? t.length : 0), 0);
};
/* when a backup was made, in plain words */
const bkWhen = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }); };
const bkKind = k => ({ daily: 'Automatic', 'before-reset': 'Before a reset', 'before-restore': 'Before a restore' }[k] || 'Saved by hand');
const bkAgo = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 2 ? 'just now' : m < 60 ? m + ' minutes ago' : m < 90 ? '1 hour ago' : m < 2880 ? Math.round(m / 60) + ' hours ago' : Math.round(m / 1440) + ' days ago'; };
/* a backup in Drive (falls back to a file in Downloads when Drive backups are not switched on yet) */
const backupNow = async kind => {
  try { const r = await App.api.post('/api/backups', { kind: kind || 'manual' }); if (App.guide) App.guide.mark('backup'); return { drive: true, backup: r.backup }; }
  catch (ex) { if (!/authorizeDrive|Drive/.test(ex.message)) throw ex; return { drive: false, rows: await saveBackup(kind === 'before-reset' ? 'before-reset' : 'backup') }; }
};
S.backup = async el => {
  // a member keeps no backups (google/client/drive.js): say where they are and who to ask, and offer nothing to press
  el.innerHTML = top('Backup and reset', '#/account') + '<div class="ph-card"><div class="bk-load"><span class="bk-spin"></span>Looking in Google Drive…</div></div>';
  let first = null, firstErr = null;
  try { first = await App.api.get('/api/backups'); } catch (ex) { firstErr = ex; }
  if (first && first.member) {
    el.innerHTML = top('Backup and reset', '#/account') +
      '<div class="ph-card bk-member"><div class="hd"><span class="ic" style="--h:#6a8fe0">' + App.ico('save') + '</span><div><h3>Kept by the family’s owner</h3>' +
        '<small>' + (first.owner ? esc(first.owner) + '’s phone' : 'The owner’s phone') + ' backs up the family every day, in their Google Drive. If something needs bringing back, ask them: they can restore it for everyone.</small></div></div></div>' +
      '<p class="pss-lead bk-note">Backups aren’t kept on members’ phones or in their Drive, so nobody who leaves the family takes a copy along.</p>';
    return;
  }
  el.innerHTML = top('Backup and reset', '#/account') +
    '<div class="ph-card"><div class="hd"><div><h3>Backups in Google Drive</h3><small>Made every day by themselves, and before a reset or a restore. The newest 30 are kept, in the "RuPeace backups" folder.</small></div></div>' +
      '<div data-bk class="bk-list"><div class="bk-load"><span class="bk-spin"></span>Looking in Google Drive…</div></div>' +
      '<div class="pss-actions"><button type="button" class="btn primary" data-bknow>Back up now</button></div></div>' +
    '<details class="pss-hid bk-files"><summary>Files on this phone</summary><div class="ph-card">' +
      '<p class="pss-lead" style="margin:0 0 10px">Save a copy as a file in Downloads, or load one from a file.</p>' +
      '<div class="pss-actions" style="margin-bottom:10px"><button type="button" class="btn" data-backup>Save a copy to Downloads</button></div>' +
      '<div class="pss-tab" data-move></div></div></details>' +
    '<div class="ph-card pss-danger"><div class="hd"><div><h3>Reset data</h3><small>A clean slate: erases everything, on Google and on every phone, including the family and every PIN. RuPeace then starts like a fresh install. A backup is saved to Google Drive first.</small></div></div>' +
      '<div class="pss-actions"><button type="button" class="btn danger" data-reset>Reset data…</button></div></div>';
  const host = el.querySelector('[data-bk]');
  let list = [];
  const draw = async () => {
    try {
      if (firstErr) { const ex = firstErr; firstErr = null; throw ex; }
      const d = first || await App.api.get('/api/backups');
      first = null;
      list = d.backups || [];
      host.innerHTML = (d.last ? '<p class="bk-last">Last backup ' + esc(bkAgo(d.last)) + '</p>' : '') +
        (list.length ? '<div class="ph-list">' + list.map((b, k) => '<button type="button" class="ph-row" data-bk-i="' + k + '"><span class="ic" style="--h:' + (b.kind === 'daily' ? '#3fb58a' : b.kind === 'manual' ? '#7466d4' : '#e0a24f') + '">' + App.ico('save') + '</span>' +
          '<span class="nm"><b>' + esc(bkWhen(b.created)) + '</b><span>' + plural(b.entries, 'entry', 'entries') + ' · ' + plural(b.people, 'person', 'people') + ' · ' + esc(bkKind(b.kind)) + '</span></span><span class="go">›</span></button>').join('') + '</div>'
          : '<div class="ph-empty" style="padding:14px 4px">No backups yet. Tap Back up now, or wait for tonight\'s automatic one.</div>') +
        '<a class="bk-folder" href="' + esc(d.folder_url) + '" target="_blank" rel="noopener">Open the folder in Google Drive ›</a>';
    } catch (ex) {
      host.innerHTML = '<div class="pss-warn">' + (/authorizeDrive/.test(ex.message)
        ? '<b>Drive backups are not switched on yet.</b> The owner gives a one-time OK in Google: open the RuPeace script and run <b>authorizeDrive</b>. Until then, Back up now saves a file to Downloads.'
        : esc(ex.message)) + '</div>';
    }
  };
  draw();
  host.addEventListener('click', e => {
    const r = e.target.closest('[data-bk-i]'); if (!r) return;
    const b = list[Number(r.dataset.bkI)];
    const d = App.bsheet({ title: 'Restore this backup?', cls: 'qa pss-sheet', focus: false, body:
      '<div class="bk-pick"><span class="ic" style="--h:var(--accent)">' + App.ico('save') + '</span><span><b>' + esc(bkWhen(b.created)) + '</b><small>' + plural(b.entries, 'entry', 'entries') + ' · ' + plural(b.people, 'person', 'people') + ' · ' + plural(b.accounts, 'account') + ' · ' + esc(bkKind(b.kind)) + '</small></span></div>' +
      '<div class="pss-warn"><b>Everything in RuPeace is replaced</b> with this backup, on every phone. What is here now is backed up to Drive first, so nothing is lost. ' + (App.security ? 'Your sign-in and PIN stay as they are.' : 'PINs stay as they are.') + '</div>' +
      '<div class="qa-err" role="alert" data-err></div>' +
      '<div class="qa-foot"><button type="button" class="btn" data-bs-close>Cancel</button><button type="button" class="btn primary" data-go>Restore</button></div>' });
    const go = d.querySelector('[data-go]'), err = d.querySelector('[data-err]');
    go.onclick = async () => {
      go.disabled = true; go.textContent = 'Restoring…'; err.textContent = '';
      try {
        const res = await App.api.post('/api/backups/restore', { id: b.id, confirm: 'REPLACE' });
        await App.loadOptions();
        d.close2();
        App.toast('Restored · ' + ((res.restored && res.restored.entries) || 0) + ' entries');
        location.replace('#/home'); App.refresh();
      } catch (ex) { err.textContent = ex.message; go.disabled = false; go.textContent = 'Restore'; }
    };
  });
  el.querySelector('[data-bknow]').onclick = async e => {
    const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Backing up…';
    try { const r = await backupNow('manual'); App.toast(r.drive ? 'Backed up to Google Drive' : 'Saved to Downloads · ' + r.rows + ' rows'); if (r.drive) draw(); }
    catch (ex) { App.fail(ex); }
    btn.disabled = false; btn.textContent = 'Back up now';
  };
  el.querySelector('[data-backup]').onclick = async e => {
    const btn = e.currentTarget; btn.disabled = true;
    try { App.toast('Saved to Downloads · ' + (await saveBackup()) + ' rows'); } catch (ex) { App.fail(ex); }
    btn.disabled = false;
  };
  el.querySelector('[data-reset]').onclick = () => {
    const drv = !!App.security;                                      // app 2.0: the family file in Google Drive
    const d = App.bsheet({ title: 'Reset data', cls: 'qa pss-sheet', focus: false, body: (drv
      ? '<div class="pss-warn"><b>This erases everything</b> in the family\'s file, on every phone: entries, accounts, categories, loans, savings, recurring rows, events, bombs, plans and the family list.</div>' +
        '<p class="pss-lead" style="margin:0">A backup goes to Google Drive first, so you can bring it back from this page. You stay signed in, with the same PIN; you are added back as the first person.</p>'
      : '<div class="pss-warn"><b>This erases everything</b> on Google and on every phone: entries, accounts, categories, loans, savings, recurring rows, planned expenses, plans, ' +
        'the family and every PIN, including yours. Nothing is kept.</div>' +
      '<p class="pss-lead" style="margin:0">A backup goes to Google Drive first. RuPeace then opens like a fresh install: you will need the <b>setup code</b>, and it offers to bring that backup back.</p>') +
      '<div class="pss-f"><label class="qa-cap" for="pss_reset">Type RESET to confirm</label><input type="text" id="pss_reset" autocomplete="off" autocapitalize="characters" placeholder="RESET" data-rs></div>' +
      '<div class="qa-err" role="alert" data-err></div>' +
      '<div class="qa-foot"><button type="button" class="btn" data-bs-close>Cancel</button><button type="button" class="btn danger" data-go>Erase everything</button></div>' });
    const inp = d.querySelector('[data-rs]'), err = d.querySelector('[data-err]'), go = d.querySelector('[data-go]');
    go.onclick = async () => {
      if (inp.value.trim().toUpperCase() !== 'RESET') { err.textContent = 'Type RESET to confirm'; inp.focus(); return; }
      inp.blur();
      const body = d.querySelector('.bs-body'), was = body.innerHTML;
      body.innerHTML = '<div class="rs-busy" role="status"><span class="bk-spin"></span><b>Backing up and erasing…</b><small>A backup goes to Google Drive, then everything is erased. This takes a few seconds; keep the app open.</small></div>';
      d.querySelector('.bs-x').hidden = true;
      const close2 = d.close2; d.close2 = () => {};                             // Back or a tap outside does not close it half way
      try {
        try { await App.api.post('/api/reset', { confirm: 'RESET', backup: true }); }           // one trip: backup and erase
        catch (ex) {
          if (!/Drive/.test(ex.message)) throw ex;
          await saveBackup('before-reset');                                    // Drive backups not switched on: a file on the phone
          await App.api.post('/api/reset', { confirm: 'RESET' });
        }
        // the app restarts from scratch (google/client/bridge.js)
      } catch (ex) {
        body.innerHTML = was; d.querySelector('.bs-x').hidden = false; d.close2 = close2;
        d.querySelector('[data-err]').textContent = ex.message;
        d.querySelector('[data-go]').onclick = go.onclick;
      }
    };
  };
  const mv = App.settingsTabs.find(t => t.id === 'move');
  if (mv) await mv.render(el.querySelector('[data-move]'));
};

})();
