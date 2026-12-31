/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — demo mode's seal (25 Dec 2026). Loads before every other script (google/web_build.py). Demo mode shows a
   made-up family (demo-data.js) on the app owner's own phone, to present RuPeace without their real figures.
   When it is on, the screens never get near the real data: everything they could reach it by is swapped here, before they run.
     storage     localStorage and sessionStorage are empty ones in memory; IndexedDB (the family's copy) is not there
     internet    nothing goes out: no Google, no Drive, no reports, no Gold, no updates (only RuPeace's own SMS rules file)
     the phone   a stand-in: no reminders, bank texts, files, sharing, sign-in or "forget this phone"; only the buzz, the
                 colours of the system bars and the app's version are real
   Nothing of a demo is kept: each opening starts it afresh. The real data, and what still waits to reach Google, stay
   where they are, untouched, until it is off; the app then opens at its lock, as always.
   One mark in the real storage, rp.demo = '1', says it is on. It counts only on the app owner's phone (rp.gold own,
   worked out by core/gold.js). If any swap does not hold, demo mode is off again and nothing of it runs.
     RPDemo {on, owner(), start(), stop(), why()}   the switch itself is in bridge-demo.js */
(function (root) {
'use strict';
const KEY = 'rp.demo';
let real = null; try { real = root.localStorage; } catch (e) { real = null; }
const read = k => { try { return real.getItem(k); } catch (e) { return null; } };
const mark = v => { try { if (v) real.setItem(KEY, v); else real.removeItem(KEY); return read(KEY) === (v || null); } catch (e) { return false; } };
const owner = () => { try { return JSON.parse(read('rp.gold') || '{}').own === true; } catch (e) { return false; } };
const reopen = () => root.location.replace(root.location.pathname);
const D = root.RPDemo = {
  on: false,
  owner,
  /** only on the app owner's phone; false when the phone would not keep the mark */
  start: () => { if (D.on || !owner() || !mark('1')) return false; reopen(); return true; },
  stop: () => { mark(null); reopen(); },
  /** it could not start: nothing more of this page runs, and the app opens as usual, at its lock */
  fail: () => { mark('failed'); D.on = false; if (root.stop) root.stop(); reopen(); },
  /** true once, after it could not start */
  why: () => { if (read(KEY) !== 'failed') return false; mark(null); return true; },
};
if (read(KEY) !== '1') return;
if (!owner()) { mark(null); return; }
D.on = true;

/* ---------- storage: empty, in memory ---------- */
const box = first => {
  const m = new Map(Object.entries(first || {}));
  return { getItem: k => (m.has(String(k)) ? m.get(String(k)) : null), setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: k => { m.delete(String(k)); },
    clear: () => { m.clear(); }, key: i => Array.from(m.keys())[i] || null, get length() { return m.size; } };
};
const look = read('ff.theme');                                       // light or dark, as the phone's owner likes it
/* the app log starts as already answered and off: it asks nothing and sends nothing (core/applog.js reads it as it loads) */
const local = box(Object.assign({ 'rp.applog': JSON.stringify({ id: 'RDEMO22', l: [], on: false, asked: 3, last: 0, next: Date.now() + 7 * 864e5, sd: '', sn: 0 }) }, look ? { 'ff.theme': look } : {})), session = box();

/* ---------- internet: only the bank message rules that come with the app ---------- */
const realFetch = root.fetch;
const gate = (u, o) => {
  let url = null; try { url = new URL(String((u && u.url) || u), root.location.href); } catch (e) { url = null; }
  const get = !(o && o.method) || /^get$/i.test(o.method);
  if (url && get && url.origin === root.location.origin && /\/sms-rules\.json$/.test(url.pathname)) return realFetch.call(root, url.href, { cache: 'no-cache' });
  return Promise.reject(new TypeError('Failed to fetch'));
};
const shut = function () { throw new TypeError('Not in demo mode'); };

/* ---------- the phone: a stand-in ---------- */
const P = root.RuPeaceAndroid, phoneOf = (k, ...a) => { try { return P && typeof P[k] === 'function' ? P[k](...a) : undefined; } catch (e) { return undefined; } };
const say = t => { if (root.App && root.App.toast) root.App.toast(t, 'info'); };
let feats = {}; try { feats = JSON.parse(phoneOf('features') || '{}') || {}; } catch (e) { feats = {}; }
let texts = [], textsOn = true;
const phone = {
  tap: () => phoneOf('tap'), setBars: (a, b) => phoneOf('setBars', a, b), setBarColors: (a, b, c, d) => phoneOf('setBarColors', a, b, c, d),
  appVersion: () => phoneOf('appVersion') || '', opening: s => phoneOf('opening', s) || null,
  features: () => JSON.stringify({ google: true, biometric: '', store: feats.store || '', selfUpdate: false, version: feats.version || '', sms: true, share: true, picker: true, appdata: true, pics: true, billing: false, mail: true, phone: 'Demo phone' }),
  call: (id, method) => { setTimeout(() => { if (root.__rpNative) root.__rpNative(id, { ok: false, error: 'Not in demo mode' }); }, 0); void method; },
  share: () => say('Nothing is shared in demo mode'), email: () => say('Nothing is sent in demo mode'), saveText: () => { say('Nothing is saved in demo mode'); return true; },
  smsState: () => JSON.stringify({ available: true, on: textsOn, perm: true, notify: true }),
  smsQueue: () => JSON.stringify({ queue: texts, skip: '[]' }),
  smsMark: (keys, state) => { let l = []; try { l = JSON.parse(keys); } catch (e) { l = []; } texts.forEach(x => { if (l.indexOf(x.key) >= 0) x.state = state; }); },
  smsUpdate: json => { let it = null; try { it = JSON.parse(json); } catch (e) { it = null; } if (!it || !it.key) return; const i = texts.findIndex(x => x.key === it.key); if (i >= 0) texts[i] = it; else texts.push(it); },
  smsOff: () => { textsOn = false; }, smsDemoOn: () => { textsOn = true; },   // what Android does after its Allow
  notifyAllowed: () => true, nudgeTakeOpen: () => false, joinTakeOpen: () => false, smsTakeOpen: () => '', remindTakeOpen: () => '', takeAsk: () => '', outside: () => false, logTake: () => '', clipCode: () => '', checks: () => null, smsTest: () => '',
};
['smsSetContext', 'remindSet', 'remindNow', 'remindTest', 'nudgeSetup', 'joinClear', 'goldIcon', 'forgetPhone', 'wakeOff', 'wakeLook', 'updateNow', 'updateLater', 'updateAllow', 'checksSet', 'smsTestArrive'].forEach(k => { phone[k] = () => {}; });
/** the made-up bank texts (demo.js) */
D.texts = l => { texts = l; };

/* ---------- swap them, and look that every swap holds ---------- */
const swaps = [['localStorage', local], ['sessionStorage', session], ['indexedDB', undefined], ['caches', undefined], ['fetch', gate], ['XMLHttpRequest', shut], ['WebSocket', shut], ['EventSource', shut], ['RuPeaceAndroid', phone]];
let held = true;
swaps.forEach(([k, v]) => { try { Object.defineProperty(root, k, { configurable: true, enumerable: true, get: () => v, set: () => {} }); } catch (e) { /* looked at below */ } if (root[k] !== v) held = false; });
try { if (root.navigator && root.navigator.sendBeacon) { Object.defineProperty(root.navigator, 'sendBeacon', { configurable: true, value: () => false }); if (root.navigator.sendBeacon('')) held = false; } } catch (e) { held = false; }
if (!held) { D.fail(); return; }
try { const s = root.document.getElementById('rpSplash'); if (s && s.classList.contains('gold')) s.classList.replace('gold', 'teal'); } catch (e) { /* only the opening screen's colour */ }
})(typeof window !== 'undefined' ? window : globalThis);
