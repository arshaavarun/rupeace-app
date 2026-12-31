/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — App owner › Give Gold (Dec 2026; approved previews 48): free Gold for one family, by its family code, or for
   everyone. Only the app owner's Google account sees the row, the page asks for this phone's PIN, and the Google script
   checks the Google sign-in for every single thing done here (google/gold.js): the row alone opens nothing.
   A gift is always Gold Family and ends on its date. Switch: 'goldgive'.
     App.goldGive.row(el)   the App owner section on the Account page (core/gold-plan.js) */
(function () {
'use strict';
const App = window.App, G = App.gold, X = App.goldLook, esc = App.esc;
if (!G || !X || !App.ps) return;
const { S, I, top, cap, HUB } = App.ps;
let tok = null, form = null, gifts = [];                        // the sign-in lasts an hour, in memory only
const add = n => App.ymd(new Date(Date.now() + n * 864e5));
const fresh = () => ({ to: 'family', code: '', till: '15', date: '', m: 'thanks', own: '', pin: String(1000 + crypto.getRandomValues(new Uint32Array(1))[0] % 9000), typed: '' });
const until = f => (f.till === 'none' ? '' : f.till === 'date' ? f.date : add(Number(f.till)));
const CODE = /^[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){2}$/;
const tidy = t => { const m = String(t || '').toUpperCase().match(/[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}/); if (m) return m[0]; const x = String(t || '').toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, '').slice(0, 12); return x.replace(/(.{4})(?=.)/g, '$1-'); };
const say = async q => G.ask(Object.assign({ idToken: tok.t }, q));
const signedIn = () => tok && Date.now() - tok.at < 50 * 60e3;

function row(el) {
  if (!App.features.on('goldgive') || !G.ownerMaybe()) return;
  const at = el.querySelector('.ac-out') || el.querySelector('.ac-del'); if (!at) return;
  at.insertAdjacentHTML('beforebegin', cap('App owner') + '<div class="ph-card ph-list"><button type="button" class="ph-row" data-givegold><span class="ic" style="background:none;box-shadow:none">' + X.coin(30) + '</span><span class="nm"><b>Give Gold</b><span>Only you see this · asks for your PIN</span></span><span class="go">' + I.right + '</span></button></div>');
  el.querySelector('[data-givegold]').onclick = enter;
}
async function enter() {
  try {
    if (!signedIn()) {
      if (!App.security || !App.security.askPin || !(await App.security.askPin('Give Gold', 'Only the app owner can open this.'))) return;
      const g = await RPDrive.signIn(); tok = { t: g.idToken, at: Date.now() };
    }
    gifts = (await say({ op: 'list' })).gifts;
    if (!G.state().see && App.me() && G.state().code) G.save((await say({ op: 'who', f: G.state().code, who: App.me().id })).marks).catch(() => {});   // from now on this person sees Gold's screens
    form = form || fresh(); location.hash = HUB + '?s=givegold';
  } catch (e) { if (!/signin|owner/.test(e.why || '')) { if (!e.cancelled) App.fail(e); return; } tok = null; App.fail(e); }
}

/* before Gold is public only the app owner's own family asks for its gifts (mayAsk in core/gold.js) */
const given = (all, code) => (!G.state().public && (all || code !== G.state().code) ? 'Given. It arrives once Gold is public.' : all ? 'Given to everyone. It arrives at each phone’s next sync.' : 'Given. It arrives at their next sync.');
const chip = (k, v, t, is) => '<button type="button" class="pchip" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + is + '"><span>' + esc(t) + '</span></button>';
const HINT = 'Only you see this page. Gold given here is Gold Family and ends on the date you pick, with no extra days.', HINTALL = 'Only you see this page. Gold given here is Gold Family and ends on the date you pick. Families who pay get the same days added before their next payment. The number to type is new each time.';
const note = t => '<div class="gg-n">' + t + '</div>';
const body = f => {
  const all = f.to === 'all', u = until(f), M = [['thanks', 'Thank you'], ['sorry', 'Sorry for the recent issues with RuPeace'], ['none', 'No reason'], ['own', 'Type my own']];
  const T = [['7', '7 days'], ['15', '15 days'], ['30', '30 days']].concat(all ? [] : [['none', 'No end']], [['date', 'Pick a date']]);
  const list = gifts.filter(g => !all || !g.code);
  return '<div class="tseg gg-seg" role="radiogroup" aria-label="Give Gold to">' + [['family', 'One family'], ['all', 'Everyone']].map(([k, t]) => '<button type="button" role="radio" data-k="to" data-v="' + k + '" aria-checked="' + (f.to === k) + '">' + t + '</button>').join('') + '</div>' +
    (all ? '' : cap('Family code') + '<div class="ph-card gg-code"><input data-gcode maxlength="40" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="K7QM-3XTP-9WDA" aria-label="Family code" value="' + esc(f.code) + '"><button type="button" class="btn" data-gpaste>Paste</button></div>') +
    cap('Until') + '<div class="ph-wrap">' + T.map(([k, t]) => chip('till', k, t, f.till === k)).join('') + '</div>' +
    (f.till === 'date' ? '<div class="ph-card gg-date">' + App.dateInput(' data-gdate aria-label="Last day"', f.date) + '</div>' : '') +
    note(f.till === 'none' ? 'Lasts until you take it back' : u ? 'Ends on <b>' + esc(App.goldPlan.dayY(u)) + '</b>' : 'Pick the last day') +
    cap('Message') + '<div class="ph-wrap">' + M.map(([k, t]) => chip('m', k, t, f.m === k)).join('') + '</div>' +
    (f.m === 'own' ? '<div class="ph-card gg-own"><textarea data-gown maxlength="90" rows="3" aria-label="Your message" placeholder="Up to 90 characters">' + esc(f.own) + '</textarea><small data-gleft>' + f.own.length + ' / 90</small></div>'
      : note('They see: <b>' + esc(App.goldPlan.msg({ m: { k: f.m } }, u)) + '</b>')) +
    (all ? cap('To confirm, type ' + f.pin.split('').join(' ')) + '<div class="ph-card gg-code"><input data-gpin inputmode="numeric" maxlength="4" autocomplete="off" aria-label="The four numbers" value="' + esc(f.typed) + '" style="letter-spacing:.3em"></div>' : '') +
    '<div class="qa-err" role="alert" data-gerr></div><button type="button" class="gld-big gld-metal" data-ggive>' + (all ? 'Give Gold to everyone' : 'Give Gold to this family') + '</button>' +
    (list.length ? cap('Given') + '<div class="ph-card ph-list">' + list.map(g => '<div class="ph-row gg-g"><span class="nm"><b>' + (g.code ? esc(g.code.slice(0, 5) + '…' + g.code.slice(-5)) : 'Everyone') + '</b><span>' + (g.until ? 'Until ' + esc(App.goldPlan.dayY(g.until)) : 'No end') + ' · ' + (g.code ? 'G-' : 'E-') + esc(g.id.slice(1, 5)) + '</span></span><button type="button" class="btn" data-gback="' + esc(g.id) + '">' + (g.code ? 'Take back' : 'End now') + '</button></div>').join('') + '</div>' : '');
};
const CSS = '.gg-seg button{min-height:38px;font-size:14px}.gg-code{display:flex;gap:10px;align-items:center;padding:9px 12px 9px 16px}.gg-code input{flex:1;min-width:0;width:100%;border:0;outline:none;background:none;color:var(--ink);font:700 18px/1.6 ui-monospace,Consolas,monospace;letter-spacing:.04em;padding:2px 0}.gg-code input::placeholder{color:var(--muted);opacity:.55;font-weight:500}.gg-code .btn,.gg-g .btn{flex:none;width:auto;min-height:36px;padding:0 13px;font-size:13px}.gg-n{font-size:13px;line-height:1.4;color:var(--ink-2);margin:0 2px}.gg-n b{color:var(--ink)}.gg-own{padding:12px 14px}.gg-own textarea{width:100%;box-sizing:border-box;border:0;outline:none;resize:none;background:none;color:var(--ink);font:400 15px/1.45 var(--font);padding:0;height:auto;min-height:66px}.gg-own small{display:block;text-align:right;color:var(--muted);font-size:12px}.gg-date{padding:8px 4px}.gg-date input{width:100%;border:0;outline:none;background-color:transparent;color:var(--ink);font:600 16px/2 var(--font)}.gg-g{cursor:default}.pss-givegold .ph-wrap .pchip{min-height:40px} .pss-givegold .pchip{height:auto;padding-top:8px;padding-bottom:8px} .pss-givegold .pchip span{white-space:normal;overflow:visible;line-height:1.3}.pss-givegold .qa-err:empty{display:none}';
if (!document.getElementById('gg-css')) { const s = document.createElement('style'); s.id = 'gg-css'; s.textContent = CSS; document.head.appendChild(s); }

S.givegold = async el => {
  if (!signedIn()) { setTimeout(() => App.swap('#/account'), 0); el.innerHTML = top('Give Gold', '#/account'); return; }
  const f = form = form || fresh(), box = document.createElement('div');
  box.className = 'ph'; box.style.cssText = 'padding:0;margin:0;min-height:0';
  el.innerHTML = top('Give Gold', '#/account', App.goldLook.coin(34, 'fam', true), HINT); App.hintWire(el); el.appendChild(box);
  const paint = () => { el.querySelector('.ph-top .hi-src').textContent = f.to === 'all' ? HINTALL : HINT; box.innerHTML = body(f); };
  paint();
  const err = t => { const e = box.querySelector('[data-gerr]'); if (e) { e.textContent = t; if (t) e.scrollIntoView({ block: 'nearest' }); } };
  box.addEventListener('input', e => {
    const t = e.target;
    if (t.matches('[data-gcode]')) { f.code = tidy(t.value); if (t.selectionStart === t.value.length || t.value.length > 14) t.value = f.code; }
    if (t.matches('[data-gpin]')) f.typed = t.value.trim();
    if (t.matches('[data-gown]')) { f.own = t.value; box.querySelector('[data-gleft]').textContent = f.own.length + ' / 90'; }
  });
  box.addEventListener('change', e => { if (e.target.matches('[data-gdate]')) { f.date = App.toIso(e.target.value); paint(); } });
  box.addEventListener('click', async e => {
    const c = e.target.closest('[data-k]');
    if (c) { f[c.dataset.k] = c.dataset.v; if (f.to === 'all' && f.till === 'none') f.till = '15'; if (f.till === 'date' && !f.date) f.date = add(15); return paint(); }
    if (e.target.closest('[data-gpaste]')) {
      let t = ''; const A = window.RuPeaceAndroid;
      try { t = A && A.clipCode ? A.clipCode() : await navigator.clipboard.readText(); } catch (x) { t = ''; }
      const i = box.querySelector('[data-gcode]');
      if (t) { f.code = i.value = tidy(t); } else { i.focus(); App.toast('No family code copied yet', 'info'); }
      return;
    }
    const g = e.target.closest('[data-ggive]'), k = e.target.closest('[data-gback]');
    if (g) {
      const u = until(f), all = f.to === 'all';
      if (!all && !CODE.test(f.code)) return err('That family code is not right. It looks like K7QM-3XTP-9WDA.');
      if (f.till !== 'none' && (!u || u < App.today())) return err('Pick a last day from today on.');
      if (f.m === 'own' && !f.own.trim()) return err('Type your message, or pick another one.');
      if (all && f.typed !== f.pin) return err('Type ' + f.pin.split('').join(' ') + ' to confirm.');
      g.disabled = true; err('');
      try {
        const text = given(all, f.code), r = await say({ op: 'give', to: all ? 'everyone' : 'family', code: all ? '' : f.code, until: u, m: { k: f.m, t: f.m === 'own' ? f.own.trim() : '' } });
        gifts.unshift(r.gift); form = Object.assign(f, fresh(), { to: f.to }); App.toast(text); paint(); G.check(true);
      } catch (ex) { g.disabled = false; err(ex.message); }
      return;
    }
    if (k) {
      const x = gifts.find(q => q.id === k.dataset.gback); if (!x) return;
      const yes = await App.confirm(x.code ? 'They lose this Gold at their next sync. Nothing they added is lost.' : 'Everyone loses this Gold at their next sync. Nothing they added is lost.', { title: x.code ? 'Take it back?' : 'End it for everyone?', okLabel: x.code ? 'Take back' : 'End now', cancelLabel: 'Keep it', danger: true });
      if (!yes) return;
      k.disabled = true;
      try { await say({ op: 'back', id: x.id }); gifts = gifts.filter(q => q !== x); App.toast(x.code ? 'Taken back' : 'Ended for everyone'); paint(); G.check(true); } catch (ex) { k.disabled = false; App.fail(ex); }
    }
  });
};
App.goldGive = { row };
})();
