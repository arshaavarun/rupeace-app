/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — who has Gold (Dec 2026), the phone's part. Nothing on screen is here: the look is core/gold-look.js, the
   locks core/gold-locks.js, the sheets core/gold-plan.js, the app owner's page core/gold-give.js. Switch: 'gold'.
   Gold is a list of small marks signed by RuPeace's Google script and kept in the family's own data
   (google/server/gold.js checks them, GET /api/gold). This file asks the script what is new for this family about
   every 6 hours (and with Sync now), checks a purchase with Google once a day, and keeps a copy of the person's own
   marks in their hidden Drive folder, so Gold they pay for goes with them. Before Gold is public only the app owner,
   and a family that holds a mark, see any of it.
     App.gold.state()        what the engine last said, plus: shown (does this person see anything Gold), on (do the
                             locks apply), plan 'none' | 'one' | 'family'
     App.gold.has(feature)   false only when the locks are on, this person has no Gold and the feature is a Gold one
     App.gold.load()         read it again from this phone (App.loadOptions does, so after every sync)
     App.gold.check(now)     ask the script (now: even if it was asked a moment ago)
     App.gold.ownerMaybe()   is this phone signed in as the app owner (the script checks for real)
     App.gold.bought(p)      a Google Play purchase {t, s} just made: checked, signed and saved for the family
     App.gold.carry(from,to) the family's data moved to a new file (bridge-datalock.js) */
(function () {
'use strict';
const App = window.App;
const NONE = { public: false, see: false, plan: 'none', now: null, gift: null, leaves: '', paid: [], alls: [], def: [], had: [], ids: [], cover: '', code: '', o: '' };
const EVERY = 6 * 3600e3, DAY = 20 * 3600e3;
const LS = 'rp.gold';                                             // {at, own, hat: my hidden copy was read for this family}
const on = () => !App.features || App.features.on('gold');
let st = NONE, busy = null;

const mem = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}') || {}; } catch (e) { return {}; } };
const keep = o => { try { localStorage.setItem(LS, JSON.stringify(Object.assign(mem(), o))); } catch (e) { /* asked again next time */ } };
const hex = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map(b => b.toString(16).padStart(2, '0')).join('');
const mail = () => String((App.familyEmail && App.familyEmail()) || '').trim().toLowerCase();
/** this Google account, scrambled: "had Gold" marks and Google Play know the person only by this */
const mine = async () => (mail() ? hex('rupeace-had:' + mail()) : '');

const locksOn = () => on() && !!(st.public || st.see);
/** May this phone contact anyone about Gold? Before Gold is public only the app owner's phone, and a family that already
 *  holds Gold: a family that cannot see Gold sends nothing for it. The app owner's own "see" mark opens it for them
 *  alone, not for the others in their family. */
const mayAsk = () => on() && !!(st.public || st.see || st.ids.some(id => id !== 'SEE') || mem().own);
const state = () => Object.assign({}, st, { on: locksOn(), shown: on() && !!(st.public || st.see || st.plan !== 'none') });
const has = id => !locksOn() || st.plan !== 'none' || !(App.features && App.features.gold(id));

function take(d, quiet) {
  const was = st.plan + state().shown + locksOn();
  st = Object.assign({}, NONE, d || {});
  try { localStorage.setItem('rp.goldlook', st.plan !== 'none' ? '1' : ''); } catch (e) { /* the opening screen stays as it is */ }
  if (App.boat) App.boat.gold(st.plan !== 'none');                // the paper boat too (core/boat.js)
  const A = window.RuPeaceAndroid;                                // the app's own icon follows (2.7.2+)
  try { if (A && A.goldIcon) A.goldIcon(st.plan !== 'none'); } catch (e) { /* an older app */ }
  document.dispatchEvent(new CustomEvent('gold', { detail: { changed: !quiet && was !== st.plan + state().shown + locksOn() } }));
  return st;
}
const load = async () => { if (!on()) return st; try { return take(await App.api.get('/api/gold'), true); } catch (e) { return st; } };   // an engine before Gold: none

const ask = async q => {
  const r = await App.br.postWeb({ gold: q });
  if (r && r.ok) return r.data;
  const e = new Error((r && r.error) || 'Could not do that just now. Try again in a moment.'); e.why = r && r.why; throw e;
};
const save = async marks => ((marks || []).length ? take(await App.api.post('/api/gold', { marks })) : st);
const parse = t => { try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.split('.')[0].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch (e) { return {}; } };

/* My own marks, kept in my hidden Drive folder too (google/client/drive.js): that I had Gold, and what I pay for. In a
   family that doesn't have them yet they are read back once: "had Gold" as it is; a purchase is asked again for here. */
async function hidden(me) {
  const D = window.RPDrive; if (!D || !D.goldGet || !st.code) return;
  if (mem().hat !== st.code) {
    const list = await D.goldGet().catch(() => null);
    if (!list) return;                                            // no answer: next time
    await save(list.filter(t => parse(t).k === 'had'));
    for (const m of list.map(parse)) if (m.k === 'paid' && m.f !== st.code && App.me()) await save((await ask({ op: 'buy', t: m.t, s: m.s, f: st.code, who: App.me().id, take: 1 })).marks).catch(() => {});
    keep({ hat: st.code });
  }
  const box = (await App.api.get('/api/gold?marks=1')).marks || [], my = App.me() ? App.me().id : 0;
  const own = box.filter(t => { const m = parse(t); return (m.k === 'had' && m.h === me) || (m.k === 'paid' && Number(m.pay) === Number(my)); });
  const sign = own.map(t => { const m = parse(t); return m.id + (m.u || ''); }).join();
  if (own.length && mem().hid !== sign) { await D.goldSave(own); keep({ hid: sign }); }
}

async function run(force) {
  if (!on() || !App.br || !App.br.fam || !App.br.fam.id || (navigator.onLine === false)) return st;
  if (!force && Date.now() - (mem().at || 0) < EVERY) return st;
  await load(); if (!st.ready) return st;                         // no key yet: nothing could be trusted, so nothing is asked
  const h = await mine();
  if (h && st.o) keep({ own: (await hex('rupeace-app-owner:' + mail())).slice(0, 8) === st.o });   // worked out on the phone
  if (!mayAsk()) return st;
  keep({ at: Date.now() });
  const q = { op: 'sync', f: st.code, ids: st.ids };
  if (h && st.cover && (st.now || {}).k !== 'all' && !st.had.includes(h)) q.had = { h, by: st.cover };
  const d = await ask(q);
  await save(d.marks);
  /* what Google says about a purchase, once a day; at once when an Everyone gift still has to move the next charge */
  for (const p of st.paid) {
    const due = p.st === 'renews' ? st.alls.find(a => !st.def.some(x => x.g === a)) : '';
    if (p.left || (!due && !force && Date.now() - (p.i || 0) < DAY)) continue;
    try { await save((await ask({ op: 'buy', t: p.t, s: p.s, f: st.code, who: p.pay, all: due || undefined })).marks); } catch (e) { if (App.applog && App.applog.buy) App.applog.buy(p.p, 'check', e); /* its own end date still holds */ }
  }
  await hidden(h).catch(() => {});
  return st;
}
/** one at a time; a failed try leaves what is there and is tried again later */
const check = force => busy || (busy = run(force).catch(e => { keep({ at: Date.now() - EVERY + 1800e3 }); if (force === 'loud') throw e; return st; }).finally(() => { busy = null; }));

async function bought(p) {
  if (!st.code) await load();
  await save((await ask({ op: 'buy', t: p.t, s: p.s, f: st.code, who: App.me().id, take: 1 })).marks);
  check(true);
  return state();
}
async function carry(from, to) {
  if (!on()) return;
  if (!st.code) await load();
  const box = (await App.api.get('/api/gold?marks=1').catch(() => ({}))).marks || [];
  if (!st.ready || !box.some(t => parse(t).k !== 'see')) return;   // the family never had any Gold: nothing to move, nothing is sent
  const d = await ask({ op: 'move', from, to, marks: box.filter(t => parse(t).k === 'paid') });
  await save(d.marks); keep({ at: 0 }); check(true);
}

App.gold = { state, mayAsk, has, load, check, ask, save, bought, carry, account: mine, ownerMaybe: () => on() && !!mem().own };
if (on()) {
  setTimeout(() => check(), 9000);                                // after the first sync has gone
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-sync-act="retry"]')) setTimeout(() => check(true), 2500); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => check(), 4000); });
}
})();
