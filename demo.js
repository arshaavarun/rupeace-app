/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — demo mode, once it is on (demo-seal.js): the made-up family and a stand-in for Google Drive. Loads after
   drive.js and before bridge.js, so the app finds a family that is signed in, with everything already here. The family's
   "file" is RuPeace's own server code (RPEngine.createRaw) on the made-up data, in this page's memory: saving, syncing and
   every sum work as they really do, and it is gone when the app closes. */
(function () {
'use strict';
const D = window.RPDemo;
if (!D || !D.on) return;
const X = window.RPDemoData, F = X && X.family;
const pad = n => String(n).padStart(2, '0'), now = new Date(), today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
let file = null;
try {
  file = window.RPEngine.createRaw({}, {}, { person: 1, file: F.id });
  const r = file.api('POST', '/api/import', { version: 1, tables: X.tables(today), confirm: 'REPLACE' });
  if (!r.ok) throw new Error(r.error);
  D.texts(X.texts(today, now.getTime()));
} catch (e) { console.error('demo mode could not be filled', e); D.fail(); return; }

const NO = 'Not in demo mode';
const no = async () => { throw new Error(NO); };
const fine = async () => ({ ok: false, cancelled: true, error: NO });
const day = n => new Date(now.getTime() - n * 864e5).toISOString();
const saved = () => { const t = X.tables(today); return [0, 1, 2, 3].map(n => ({ id: 'demo-' + n, name: 'RuPeace backup', created: day(n + 0.3), kind: 'daily', entries: t.entries.length - n * 2, people: t.people.length, accounts: t.accounts.length })); };
async function call(id, method, url, body) {
  const path = String(url).split('?')[0], ok = data => ({ ok: true, data });
  if (path === '/api/sync' && method === 'POST') return file.api(method, url, body);
  if (path === '/api/auth/me') return ok({ person: { id: 1 } });
  if (path === '/api/lock' && method === 'GET') return ok(X.lock());
  if (path === '/api/backups' && method === 'GET') return ok({ backups: saved(), last: now.getTime() - 0.3 * 864e5, folder_url: 'https://drive.google.com/drive/my-drive', keep: 30 });
  if (path === '/api/backups/offer') return ok({ empty: false, backups: [] });
  return { ok: false, error: NO };                                   // back up, restore, reset, import, lock: not here
}
window.RPDrive = {
  available: true, features: { google: true, biometric: '', picker: true, appdata: true },
  raw: no,   // gmail-hook: nothing reaches Google from demo mode
  native: async m => { if (m !== 'smsEnable') return fine(); RuPeaceAndroid.smsDemoOn(); return { ok: true }; }, signIn: no, signOut: fine, allow: no, pick: no,
  find: async () => [{ id: F.id, name: F.name, ownedByMe: true }], create: no, adopt: no, share: no, unshare: no, importAll: no, deleteMine: no,
  open: async id => ({ id, name: F.name, owner: F.email, ownerName: 'Arjun', locked: 'demo', moved: '' }), follow: no,
  unlockKey: async () => ({ ok: true, locked: true }), askJoin: no, approveJoin: no, pendingJoins: () => [],
  quota: async () => ({ limit: 16106127360, usage: 4992899482, free: 11113227878, pct: 0.31, full: false }),
  goldGet: async () => [], goldSave: no, goldForget: no,
  me: async () => ({ displayName: 'Arjun', photoLink: '' }), call,
};
/* what the phone would remember by now, so nothing for a first day shows up: made up too, in the demo's own storage */
const put = (k, v) => localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
put('rp.drive', { id: F.id, name: F.name, email: F.email, person: 1, gname: F.gname, photo: '', photoAt: now.getTime(), mine: true });
put('rp.co.welcomed', today.slice(0, 7));                            // the month's welcome (core/phone-close.js) would greet you at every opening
})();
