/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — Google storage (part of the link to Google, after bridge-signin.js). Google refuses new files, and changes
   to the family file, while its owner's Google storage is full. Here:
   - this account's storage, checked on opening, on coming back to the app, and now and then (RPDrive.quota);
   - on Home, from 95% full, a warning that stays (no dismiss) for the family file's owner;
   - "Data only on phone", a line on Home that opens to say why: a family that started on the phone because the storage
     was full (bridge-signin.js), the owner's storage full now, or (for a member) Google refusing for the owner's storage;
   - moving the phone's data into Google, behind a window that can't be closed until it's done. */
(function () {
'use strict';
const B = window.App && App.br;
if (!B || !B.DRIVE || !window.RPDrive) return;
const { saveFam, savePerson, heroBox, esc } = B;

const QKEY = 'rp.quota';
let Q = (() => { try { return JSON.parse(localStorage.getItem(QKEY) || 'null'); } catch (e) { return null; } })();
let checking = null, moving = null, wasFull = false, open = false;

const phoneOnly = () => !!(B.fam && B.fam.local);
const status = () => { try { return (App.sync && App.sync.status()) || {}; } catch (e) { return {}; } };
const owner = () => !!(B.fam && (B.fam.local || B.fam.mine));
const ownerFull = () => !phoneOnly() && owner() && !!(Q && Q.full);
const storageErr = e => /quota|storage/i.test(String(e || ''));
const memberFull = () => !phoneOnly() && !owner() && storageErr(status().error);
/** no sync while there is nowhere to send to: a phone-only family, a move that stopped half way (it goes on behind
 *  the window: move() below), or the owner's storage full (every try would be refused; it goes on once there's room) */
B.syncPaused = () => !!(B.fam && (B.fam.local || (B.fam.connecting && !moving) || ownerFull()));

const GB = 1073741824;
const gb = n => { const v = n / GB; return (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10) + ' GB'; };
const SVG = p => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
const I = {
  phone: SVG('<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>'),
  cloud: SVG('<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 9.5 4.25 4.25 0 0 0 7 18z"/><path d="M12 11v3M12 16.5v.01"/>'),
  down: SVG('<path d="m6 9 6 6 6-6"/>'),
};
const FREE = 'https://one.google.com/storage/management';
const CSS = '<style id="rpStoreCss">' +
  '.st-only{margin:4px 0 12px;border-radius:16px;background:var(--bad-bg);color:var(--ink);overflow:hidden}' +
  '.st-only>summary{list-style:none;display:flex;align-items:center;gap:10px;padding:11px 14px;cursor:pointer;font-size:14.5px}' +
  '.st-only>summary::-webkit-details-marker{display:none}.st-only>summary b{flex:1}.st-only>summary small{color:var(--muted);font-size:12.5px}' +
  '.st-only svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
  '.st-only>summary>svg:first-child{color:var(--bad)}.st-only>summary .st-chev{color:var(--muted);transition:transform .2s}.st-only[open]>summary .st-chev{transform:rotate(180deg)}' +
  '.st-body{padding:0 14px 14px 44px;font-size:13.5px;line-height:1.5;color:var(--muted)}.st-body p{margin:0 0 8px}.st-body b{color:var(--ink)}' +
  '.st-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.st-acts .btn{height:38px;font-size:13.5px}' +
  '.st-warn{display:flex;gap:12px;align-items:flex-start;margin:4px 0 12px;padding:12px 14px;border-radius:16px;background:var(--warn-bg);border:1px solid var(--warn-line);color:var(--warn-ink);font-size:13.5px;line-height:1.45}' +
  '.st-warn b{display:block;font-size:14.5px;margin-bottom:2px}.st-warn a{color:inherit;font-weight:700;text-decoration:none}' +
  '.st-warn svg{width:22px;height:22px;flex:none;margin-top:1px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
  '.st-bar{height:5px;border-radius:3px;background:rgba(127,127,127,.25);margin:8px 0 6px;overflow:hidden}.st-bar i{display:block;height:100%;background:currentColor;border-radius:3px}' +
  '.hx-pbar{height:8px;border-radius:4px;background:var(--grid);overflow:hidden;margin:6px 0 2px;position:relative}' +
  '.hx-pbar i{position:absolute;left:0;top:0;bottom:0;background:var(--accent);border-radius:4px;transition:width .5s ease}' +
  '.hx-pbar.go i::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.45),transparent);animation:st-sweep 1.2s linear infinite}' +
  '@keyframes st-sweep{from{transform:translateX(-100%)}to{transform:translateX(100%)}}' +
  '</style>';
if (!document.getElementById('rpStoreCss')) document.head.insertAdjacentHTML('beforeend', CSS);

/* ---------- Home: the warning, or "Data only on phone" ---------- */
function topHtml() {
  if (!B.fam) return '';
  const n = Number(status().pending) || 0, waits = phoneOnly() ? 'Not backed up' : n ? n + ' waiting' : '';
  const line = (body, acts) => '<details class="st-only" data-st-line' + (open ? ' open' : '') + '><summary>' + I.phone + '<b>Data only on phone</b>' +
    (waits ? '<small>' + esc(waits) + '</small>' : '') + '<span class="st-chev">' + I.down + '</span></summary><div class="st-body">' + body +
    '<div class="st-acts">' + acts + '</div></div></details>';
  const copy = '<a class="btn" href="#/settings?s=backup">Save a copy to this phone</a>';
  const free = '<a class="btn" href="' + FREE + '" target="_blank" rel="noopener">Free up space</a>';
  if (phoneOnly()) {
    return line('<p>RuPeace has <b>never been connected to Google Drive</b> on this account: your Google storage was full when you started. So nothing is backed up yet, and your family can’t see or add to it.</p>' +
      '<p>If this phone is lost or reset, or RuPeace is removed, <b>this data is gone</b>. Free up space in Google Drive, Gmail or Photos, then move it to Google Drive. RuPeace also checks by itself each time you open it.</p>',
      '<button type="button" class="btn primary" data-st-move>Move to Google Drive</button>' + free + copy);
  }
  if (ownerFull()) {
    return line('<p>Your <b>Google storage is full</b>, so Google won’t take RuPeace’s changes. ' + (n ? '<b>' + n + (n > 1 ? ' changes are' : ' change is') + ' only on this phone</b>, and your' : 'Your') +
      ' family can’t save their changes either until there’s space.</p><p>Your family file is safe in Google Drive. Free up space in Google Drive, Gmail or Photos: RuPeace sends everything the moment there’s room.</p>',
      '<button type="button" class="btn primary" data-st-check>I’ve freed up space</button>' + free + (n ? copy : ''));
  }
  if (memberFull()) {
    return line('<p>Google won’t take changes to the family file because <b>the family owner’s Google storage is full</b>. ' + (n ? '<b>' + n + (n > 1 ? ' changes are' : ' change is') + ' only on this phone</b> for now.' : '') + '</p>' +
      '<p>Ask them to free up space in Google Drive, Gmail or Photos. Your changes go up by themselves once there’s room.</p>',
      '<button type="button" class="btn primary" data-st-retry>Try again</button>' + (n ? copy : ''));
  }
  if (owner() && Q && Q.limit && Q.pct >= 0.95) {
    return '<div class="st-warn" role="status">' + I.cloud + '<div><b>Your Google storage is ' + Math.min(99, Math.round(Q.pct * 100)) + '% full</b>' +
      'When it’s full, your family can’t save to RuPeace: changes wait on each phone until there’s space.' +
      '<div class="st-bar"><i style="width:' + Math.min(100, Math.round(Q.pct * 100)) + '%"></i></div>' + esc(gb(Q.usage)) + ' of ' + esc(gb(Q.limit)) + ' used · ' +
      '<a href="' + FREE + '" target="_blank" rel="noopener">Free up space ›</a></div></div>';
  }
  return '';
}
App.storeTop = () => '<div data-store-top>' + topHtml() + '</div>';
function paint() {
  const html = topHtml();
  document.querySelectorAll('[data-store-top]').forEach(h => { if (h.dataset.html !== html) { h.dataset.html = html; h.innerHTML = html; } });
}
document.addEventListener('toggle', e => { if (e.target && e.target.matches && e.target.matches('[data-st-line]')) open = e.target.open; }, true);
document.addEventListener('click', e => {
  if (e.target.closest('[data-st-move]')) { move(true); return; }
  if (e.target.closest('[data-st-check]')) { check(true).then(() => { if (ownerFull()) App.toast('Your Google storage is still full.', true); }); return; }
  if (e.target.closest('[data-st-retry]') && App.sync) App.sync.syncNow();
});

/* ---------- this account's storage ---------- */
function check(force) {
  if (checking) return checking;
  if (!B.fam || (B.offlineNow && B.offlineNow())) return Promise.resolve();
  if (!force && Q && Date.now() - (Q.at || 0) < (Q.pct >= 0.9 ? 5 : 30) * 60e3) return Promise.resolve();
  checking = (async () => {
    try {
      const q = await RPDrive.quota();
      Q = { pct: q.pct, full: q.full, usage: q.usage, limit: q.limit, at: Date.now() };
      try { localStorage.setItem(QKEY, JSON.stringify(Q)); } catch (e) { /* kept in memory */ }
      if (B.fam && B.fam.id && B.fam.mine == null) {                      // the family file's owner? (once)
        const f = (await RPDrive.find()).find(x => x.id === B.fam.id);
        saveFam(Object.assign({}, B.fam, { mine: !!(f && f.ownedByMe) }));
      }
    } catch (e) { /* the next look */ }
    checking = null;
    paint();
    after();
  })();
  return checking;
}
/** what the latest look means: move a phone-only family in once there's room; finish a move that stopped half way;
 *  send what waited while the owner's storage was full */
function after() {
  if (!B.fam || moving) return;
  if (B.fam.connecting || (phoneOnly() && Q && !Q.full)) { move(false); return; }
  const full = ownerFull();
  if (wasFull && !full && (Number(status().pending) || 0) > 0) catchUp();
  wasFull = full;
}

/* ---------- the window while data goes up: can't be closed until it's done (or says why it couldn't) ---------- */
function progress(title, steps) {
  const box = heroBox(title);
  const draw = (k, err, extra) => {
    const pct = Math.round(Math.min(k, steps.length - 1) / (steps.length - 1) * 100);
    box.show({ hero: 'mid', icon: 'rupee', body: '<p class="hx-t">' + esc(title) + '</p>' +
      '<p class="hx-s">' + (err ? 'It stopped before the end. Nothing is lost: it’s all still on this phone.' : 'Keep RuPeace open. RuPeace comes back when it’s done.') + '</p>' +
      '<div class="hx-pbar' + (err || k >= steps.length - 1 ? '' : ' go') + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + Math.max(6, pct) + '%"></i></div>' +
      '<ol class="hx-steps">' + steps.map((s, i) => '<li class="' + (i < k || k === steps.length - 1 ? 'ok' : i === k ? (err ? 'bad' : 'now') : '') + '"><i aria-hidden="true">' +
        (i < k || k === steps.length - 1 ? '✓' : i === k && err ? '!' : '') + '</i><div>' + esc(s) + '</div></li>').join('') + '</ol>' +
      (err ? '<p class="hx-err" role="alert">' + esc(err) + '</p>' : '') + (extra || '') });
    return box.querySelector('.hx-in');
  };
  return { box, draw };
}

/** a phone-only family (or one whose move stopped half way) goes into Google Drive: a new family file, or this
 *  account's own one if there is one already (asked first) */
function move(asked) {
  if (moving) return moving;
  if (!B.fam || !B.local || !B.local.has()) return Promise.resolve(false);
  moving = (async () => {
    const n = Number(B.local.status().pending) || 0;
    const steps = ['Checking your Google storage', 'Making your family file', 'Moving your data' + (n ? ' (' + n + (n > 1 ? ' changes)' : ' change)') : ''), 'Done'];
    const w = progress('Moving your data to Google Drive', steps);
    const fail = (k, msg) => new Promise(res => {
      const inn = w.draw(k, msg, '<div class="hx-sp"></div><button class="hx-btn hx-pri" type="button" data-ok>OK</button>');
      inn.querySelector('[data-ok]').onclick = () => { w.box.close(); res(false); };
    });
    try {
      w.draw(0);
      const q = await RPDrive.quota();
      Q = { pct: q.pct, full: q.full, usage: q.usage, limit: q.limit, at: Date.now() };
      try { localStorage.setItem(QKEY, JSON.stringify(Q)); } catch (e) { /* kept in memory */ }
      if (q.full) {
        if (!asked && !B.fam.connecting) { w.box.close(); return false; }   // a quiet look on opening: nothing to say
        return await fail(0, 'Your Google storage is still full (' + gb(q.usage) + ' of ' + gb(q.limit) + '). Free up space in Google Drive, Gmail or Photos, then try again.');
      }
      w.draw(1);
      let id = B.fam.connecting || '', fresh = !!B.fam.fresh;
      if (!id) {
        const files = await RPDrive.find();
        if (files.length) {                                           // made on another phone with this account
          const f = files[0];
          const yes = await new Promise(res => {
            const inn = w.draw(1, '', '<p class="hx-s" style="margin-top:6px">There’s already a RuPeace family in your Google Drive: <b>' + esc(f.name.replace(/^RuPeace · /, '')) + '</b>. Add this phone’s data to it?</p>' +
              '<div class="hx-sp"></div><button class="hx-btn hx-pri" type="button" data-yes>Add to that family</button><button class="hx-link" type="button" data-no>Not now</button>');
            inn.querySelector('[data-yes]').onclick = () => res(true);
            inn.querySelector('[data-no]').onclick = () => res(false);
          });
          if (!yes) { w.box.close(); return false; }
          w.draw(1);
          id = f.id; fresh = false;
        } else {
          id = await RPDrive.create(B.fam.name || 'Our family', { email: B.fam.email || '' });
          fresh = true;
        }
        saveFam(Object.assign({}, B.fam, { connecting: id, fresh }));
      }
      w.draw(2);
      // a move that stopped after its changes reached the new file (the answer lost): that file holds it all, so the
      // phone takes Google's copy instead of sending it all again (only a new file: nobody else writes to it)
      if (fresh && B.fam.setupSeq != null && Number(B.local.status().pending) > 0) {
        const probe = await RPDrive.call(id, 'POST', '/api/sync', { device: 'probe-' + Date.now(), since: Number(B.fam.setupSeq), changes: [] }, B.fam.person);
        if (probe.ok && Number(probe.data.seq) > Number(B.fam.setupSeq)) {
          const all = await RPDrive.call(id, 'POST', '/api/sync', { device: B.local.device() || 'copy', since: 0, changes: [] }, B.fam.person);
          if (!all.ok) throw new Error(all.error);
          await B.local.clear();
          await B.local.pull(B.fam.person, all.data);
        }
      }
      if (B.fam.setupSeq == null) {                                   // this person's row in the file first
        const rows = (B.local.api('GET', '/api/setup/people').data || {}).rows || [];
        const mail = String(B.fam.email || '').toLowerCase();
        const self = rows.find(p => Number(p.id) === Number(B.person)) || rows.find(p => String(p.email || '').toLowerCase() === mail) || { name: B.fam.gname || 'Me', relation: 'Self', email: B.fam.email, earns: 1, active: 1 };
        const a = await RPDrive.adopt(id, self, B.fam.email);
        saveFam(Object.assign({}, B.fam, { id, local: false, person: a.person, setupSeq: a.seq, mine: fresh || !!B.fam.mine }));
        savePerson(a.person);
        B.local.setPerson(a.person);
      }
      for (let i = 0; i < 6 && Number(B.local.status().pending) > 0; i++) {
        const r = await B.local.sync();
        if (r && r.paused) throw new Error('RuPeace could not start sending. Try again.');
        if (!r || !r.ok) throw new Error(B.local.status().error || (r && r.offline ? 'No internet. Try again when you’re online.' : 'Google didn’t take it. Try again.'));
      }
      if (Number(B.local.status().pending) > 0) throw new Error('Some changes are still waiting. Try again.');
      try { const s = localStorage.getItem('rp.setup.here'); if (s && !localStorage.getItem('rp.setup.' + id)) localStorage.setItem('rp.setup.' + id, s); } catch (e) { /* ignore */ }
      const f = Object.assign({}, B.fam); delete f.connecting; delete f.setupSeq; delete f.fresh; delete f.local;
      saveFam(f);
      w.draw(3);
      await new Promise(r => setTimeout(r, 900));
      w.box.close();
      App.toast('Your data is in Google Drive now');
      if (App.loadOptions) { try { await App.loadOptions(); } catch (e) { /* ignore */ } }
      App.refresh();
      return true;
    } catch (e) {
      const k = B.fam && B.fam.connecting ? 2 : 1;
      return await fail(k, e.code === 'full' ? e.message : (e.message || 'That didn’t work. Try again.'));
    } finally {
      moving = null;
      paint();
      if (App.sync && !B.syncPaused()) App.sync.syncNow();
    }
  })();
  return moving;
}

/** the owner's storage has room again: what waited goes up behind the window */
function catchUp() {
  if (moving || !B.local) return;
  const n = Number(status().pending) || 0;
  moving = (async () => {
    const w = progress('Sending your changes to Google', ['Checking your Google storage', 'Sending ' + n + (n > 1 ? ' waiting changes' : ' waiting change'), 'Done']);
    try {
      w.draw(1);
      for (let i = 0; i < 6 && Number(B.local.status().pending) > 0; i++) {
        const r = await B.local.sync();
        if (!r || !r.ok) throw new Error(B.local.status().error || 'Google didn’t take them yet. RuPeace tries again by itself.');
      }
      w.draw(2);
      await new Promise(r => setTimeout(r, 800));
      w.box.close();
      App.toast('Everything is in Google Drive again');
    } catch (e) {
      await new Promise(res => { const inn = w.draw(1, e.message, '<div class="hx-sp"></div><button class="hx-btn hx-pri" type="button" data-ok>OK</button>'); inn.querySelector('[data-ok]').onclick = () => { w.box.close(); res(); }; });
    } finally { moving = null; paint(); }
  })();
  return moving;
}

wasFull = ownerFull();                         // full when last looked: what waits goes up once there's room

/* ---------- when to look ---------- */
if (App.sync && App.sync.onChange) {
  let lastErr = '';
  App.sync.onChange(() => {
    paint();
    const e = String(status().error || '');
    if (e !== lastErr) { lastErr = e; if (storageErr(e) && owner()) check(true); }   // refused for storage: look now
  });
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && B.fam && !B.inSignIn()) check(!!(B.fam.local || ownerFull())); });
B.storeCheck = check;
B.storeMove = move;
})();
