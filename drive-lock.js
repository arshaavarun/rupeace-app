/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the family data lock: the crypto, and this phone's keys. google/client/drive.js does the Google part.

   A locked family file is scrambled with a family key (AES-GCM, 256 bits) that only the family's phones hold, with a
   hidden copy in each person's own Google account (Drive's app data folder: only RuPeace can open it, and it never shows
   in Drive). No recovery code: a reinstall or a new phone gets the key back from that hidden copy after Google sign-in,
   and a new family member's phone is let in by any family phone (tab _keys: the phone's public key, then the family key
   wrapped for it).

   In a locked Sheet each row of a data tab (and of _props, but for its SYNC_SEQ row) is one AES-GCM blob,
   'rp1.' + base64url(iv | ciphertext), tied to the file, the key, the tab and the row number (a row can't be moved or
   swapped), cut into cells of 40,000 characters when long. A seal (HMAC over every stored row: _props row SEAL) catches
   a row deleted, added or put back from an older copy.

   window.RPLock:
     .ok                                     this phone can lock (WebCrypto)
     .newKey() -> {kid, raw}                 a new family key
     .kidOf(raw) -> kid                      the key's short name (12 hex), so a key can be checked against its name
     .cipher(raw) -> {kid, encRow, decRow, seal, encText, decText}   (kept per key)
     .canon(tabs) -> string                  what the seal covers: every stored row of every tab, in one order
     .local.get(file) / .set(file, kid, raw) / .byKid(kid) / .forget(file) / .forgetAll()   the family keys on this phone
     .device() -> {id, pub}                  this phone's own key pair (ECDH P-256), made once
     .wrapFor(file, kid, raw, device, pub) -> 'w1.…'   the family key for another phone
     .unwrap(file, kid, wrap) -> raw         a family key wrapped for this phone
     .b64 / .unb64                           base64url
     .sameMail(a, b)                         two emails are the same Google account */
(function () {
'use strict';
const C = typeof crypto !== 'undefined' && crypto && crypto.subtle ? crypto : null;
const S = C ? C.subtle : null;
const te = new TextEncoder();
const td = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;
const CHUNK = 40000;                                    // Google refuses a cell over 50,000 characters

/* ---------- base64url, by hand (no atob/btoa where the tests run) ---------- */
const AL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const REV = (() => { const r = {}; for (let i = 0; i < AL.length; i++) r[AL[i]] = i; return r; })();
function b64(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 3) {
    const a = u8[i], b = u8[i + 1], c = u8[i + 2];
    s += AL[a >> 2] + AL[((a & 3) << 4) | ((b || 0) >> 4)];
    if (i + 1 < u8.length) s += AL[((b & 15) << 2) | ((c || 0) >> 6)];
    if (i + 2 < u8.length) s += AL[c & 63];
  }
  return s;
}
function unb64(s) {
  s = String(s || '');
  const out = new Uint8Array(Math.floor(s.length * 3 / 4));
  let o = 0;
  for (let i = 0; i < s.length; i += 4) {
    const a = REV[s[i]], b = REV[s[i + 1]], c = REV[s[i + 2]], d = REV[s[i + 3]];
    if (a === undefined || b === undefined || (i + 2 < s.length && c === undefined) || (i + 3 < s.length && d === undefined)) throw new Error('bad base64');
    out[o++] = (a << 2) | (b >> 4);
    if (c !== undefined) out[o++] = ((b & 15) << 4) | (c >> 2);
    if (d !== undefined) out[o++] = ((c & 3) << 6) | d;
  }
  return out.slice(0, o);
}
const cat = (...parts) => { const n = parts.reduce((s, p) => s + p.length, 0), o = new Uint8Array(n); let i = 0; parts.forEach(p => { o.set(p, i); i += p.length; }); return o; };
const hex = u8 => Array.from(u8).map(x => (x + 0x100).toString(16).slice(1)).join('');
const sha = async (label, raw) => new Uint8Array(await S.digest('SHA-256', cat(te.encode(label), raw)));
const rnd = n => C.getRandomValues(new Uint8Array(n));
const utf8 = u8 => (td ? td.decode(u8) : decodeURIComponent(escape(String.fromCharCode.apply(null, Array.from(u8)))));
/** two emails are the same Google account (case and spaces aside); an empty one is nobody's */
const sameMail = (a, b) => { const x = String(a || '').trim().toLowerCase(); return !!x && x === String(b || '').trim().toLowerCase(); };
const bad = msg => { const e = new Error(msg || 'The family file was changed outside RuPeace.'); e.tampered = true; return e; };

async function kidOf(raw) { return hex(await sha('rupeace-kid\n', raw)).slice(0, 12); }
function newKey() { const raw = rnd(32); return kidOf(raw).then(kid => ({ kid, raw })); }

/* ---------- one family key: rows, texts and the seal ---------- */
const CIPHERS = new Map();                              // kid -> Promise<cipher>
function cipher(raw) {
  raw = raw instanceof Uint8Array ? raw : unb64(raw);
  return kidOf(raw).then(kid => {
    if (CIPHERS.has(kid)) return CIPHERS.get(kid);
    const p = (async () => {
      const aes = await S.importKey('raw', await sha('rupeace-aes\n', raw), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
      const mac = await S.importKey('raw', await sha('rupeace-mac\n', raw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
      const enc = async (aad, bytes) => { const iv = rnd(12); return cat(iv, new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad) }, aes, bytes))); };
      const dec = async (aad, u8) => {
        if (u8.length < 28) throw bad();
        try { return new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: u8.slice(0, 12), additionalData: te.encode(aad) }, aes, u8.slice(12))); }
        catch (e) { throw bad(); }
      };
      const rowAad = (file, tab, i) => 'rupeace-row\n' + file + '\n' + kid + '\n' + tab + '\n' + i;
      return {
        kid,
        /** a row's cells -> the cells to store: one blob, cut into pieces when long */
        async encRow(file, tab, i, cells) {
          const s = 'rp1.' + b64(await enc(rowAad(file, tab, i), te.encode(JSON.stringify(cells))));
          const out = [];
          for (let k = 0; k < s.length; k += CHUNK) out.push(s.slice(k, k + CHUNK));
          return out;
        },
        /** the stored cells of a row -> its cells; a row that is not one of ours, or was moved or changed: refused */
        async decRow(file, tab, i, stored) {
          const s = (stored || []).map(x => (x == null ? '' : String(x))).join('');
          if (s.indexOf('rp1.') !== 0) throw bad();
          let u8;
          try { u8 = unb64(s.slice(4)); } catch (e) { throw bad(); }
          const cells = JSON.parse(utf8(await dec(rowAad(file, tab, i), u8)));
          if (!Array.isArray(cells)) throw bad();
          return cells;
        },
        async seal(text) { return hex(new Uint8Array(await S.sign('HMAC', mac, te.encode(text)))); },
        async encText(aad, text) { return 'rp1.' + b64(await enc('rupeace-text\n' + aad + '\n' + kid, te.encode(text))); },
        async decText(aad, s) {
          s = String(s || '');
          if (s.indexOf('rp1.') !== 0) throw bad('That isn’t something RuPeace locked.');
          let u8;
          try { u8 = unb64(s.slice(4)); } catch (e) { throw bad(); }
          return utf8(await dec('rupeace-text\n' + aad + '\n' + kid, u8));
        },
      };
    })();
    CIPHERS.set(kid, p);
    return p;
  });
}

/** What the seal covers, the same however Google hands it back: every tab by name, its rows as text with the empty
 *  cells at the end and the empty rows at the end left off; _props without its SEAL row. A tab with nothing in it is
 *  left out (an empty tab added in Google Sheets changes nothing; a tab emptied or removed does). */
function canon(tabs) {
  const out = Object.keys(tabs).sort().map(t => {
    let rows = (tabs[t] || []).map(r => { const a = (Array.isArray(r) ? r : []).map(x => (x == null ? '' : String(x))); while (a.length && a[a.length - 1] === '') a.pop(); return a; });
    if (t === '_props') rows = rows.filter(r => r[0] !== 'SEAL');
    while (rows.length && !rows[rows.length - 1].length) rows.pop();
    return [t, rows];
  }).filter(x => x[1].length);
  return JSON.stringify(out);
}

/* ---------- the family keys on this phone: {file id: {kid, k}} ---------- */
const FK = 'rp.fk';
const ls = () => { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } };
const all = () => { try { const s = ls(); return (s && JSON.parse(s.getItem(FK) || '{}')) || {}; } catch (e) { return {}; } };
const keep = m => { try { const s = ls(); if (s) { if (Object.keys(m).length) s.setItem(FK, JSON.stringify(m)); else s.removeItem(FK); } } catch (e) { /* ignore */ } };
const local = {
  get(file) { const x = all()[file]; if (!x || !x.kid || !x.k) return null; try { return { kid: x.kid, raw: unb64(x.k) }; } catch (e) { return null; } },
  set(file, kid, raw) { const m = all(); m[file] = { kid, k: b64(raw instanceof Uint8Array ? raw : unb64(raw)) }; keep(m); },
  byKid(kid) { const m = all(); for (const f of Object.keys(m)) if (m[f] && m[f].kid === kid) return this.get(f); return null; },
  forget(file) { const m = all(); delete m[file]; keep(m); },
  forgetAll() { keep({}); try { const s = ls(); if (s) s.removeItem(DK); } catch (e) { /* ignore */ } DEV = null; },
};

/* ---------- this phone's own key pair, to be let in: the private half never leaves the phone ---------- */
const DK = 'rp.dev';
const EC = { name: 'ECDH', namedCurve: 'P-256' };
let DEV = null;                                         // Promise<{id, pub, priv}>
function device() {
  if (DEV) return DEV.then(d => ({ id: d.id, pub: d.pub }));
  DEV = (async () => {
    const s = ls();
    let kept = null;
    try { kept = s && JSON.parse(s.getItem(DK) || 'null'); } catch (e) { kept = null; }
    if (kept && kept.id && kept.pub && kept.jwk) {
      try { return { id: kept.id, pub: kept.pub, priv: await S.importKey('jwk', kept.jwk, EC, false, ['deriveBits']) }; } catch (e) { /* made again below */ }
    }
    const kp = await S.generateKey(EC, true, ['deriveBits']);
    const pub = b64(new Uint8Array(await S.exportKey('raw', kp.publicKey)));
    const jwk = await S.exportKey('jwk', kp.privateKey);
    const id = 'd' + hex(rnd(6));
    try { if (s) s.setItem(DK, JSON.stringify({ id, pub, jwk })); } catch (e) { /* this run only */ }
    return { id, pub, priv: await S.importKey('jwk', jwk, EC, false, ['deriveBits']) };
  })();
  DEV.catch(() => { DEV = null; });
  return DEV.then(d => ({ id: d.id, pub: d.pub }));
}
const wrapAad = (file, dev, kid) => 'rupeace-wrap\n' + file + '\n' + dev + '\n' + kid;
async function kek(shared, aad) { return S.importKey('raw', await sha(aad + '\n', new Uint8Array(shared)), { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); }
/** the family key, for the phone with public key `pub` */
async function wrapFor(file, kid, raw, dev, pub) {
  const them = await S.importKey('raw', unb64(pub), EC, false, []);
  const eph = await S.generateKey(EC, true, ['deriveBits']);
  const aad = wrapAad(file, dev, kid);
  const k = await kek(await S.deriveBits({ name: 'ECDH', public: them }, eph.privateKey, 256), aad);
  const iv = rnd(12);
  const ct = new Uint8Array(await S.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad) }, k, raw));
  return 'w1.' + b64(cat(new Uint8Array(await S.exportKey('raw', eph.publicKey)), iv, ct));
}
/** a family key wrapped for this phone; it must be the key named `kid` */
async function unwrap(file, kid, wrap) {
  await device();
  const d = await DEV;
  const u8 = unb64(String(wrap || '').replace(/^w1\./, ''));
  if (u8.length < 65 + 12 + 16) throw new Error('That key is not for this phone.');
  const aad = wrapAad(file, d.id, kid);
  const eph = await S.importKey('raw', u8.slice(0, 65), EC, false, []);
  const k = await kek(await S.deriveBits({ name: 'ECDH', public: eph }, d.priv, 256), aad);
  let raw;
  try { raw = new Uint8Array(await S.decrypt({ name: 'AES-GCM', iv: u8.slice(65, 77), additionalData: te.encode(aad) }, k, u8.slice(77))); }
  catch (e) { throw new Error('That key is not for this phone.'); }
  if ((await kidOf(raw)) !== kid) throw new Error('That key is not for this phone.');
  return raw;
}

window.RPLock = { ok: !!S, newKey, kidOf, cipher, canon, local, device, wrapFor, unwrap, b64, unb64, bad, sameMail };
})();
