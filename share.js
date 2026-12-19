/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — sharing: the phone's own share menu (WhatsApp, Messages, Gmail, anything installed), Share RuPeace (just
   the download link, for friends), a QR code sheet, and a note when someone you invited joins.
   App.share(text) -> true if it went to a share menu. App.shareApp(). App.qrSheet({title, sub, link, foot, alt}).
   App.copyText(text) -> bool. App.SITE: where the app's pages are. */
(function () {
'use strict';
const esc = App.esc;
App.SITE = 'https://arshaavarun.github.io/rupeace-app/';
const SI = {
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
  qr: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/></svg>',
  copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>',
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4z"/><path d="M9 8.5c0 3 2.5 6 6 6.5l1.2-1.4-1.9-1-1 .8a5 5 0 0 1-2.6-2.6l.8-1-1-1.9z"/></svg>',
  sms: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/></svg>',
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
};
App.shareIcons = SI;

App.copyText = async text => {
  try { await navigator.clipboard.writeText(text); return true; }
  catch (e) {                                                       // older WebViews: copy through a hidden box
    const t = document.createElement('textarea'); t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;top:0';
    document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { ok = false; } t.remove();
    return ok;
  }
};

/** the phone's share menu: the app's own (2.4+), the browser's, or a small sheet with the usual ways */
App.share = async (text, subject) => {
  const A = window.RuPeaceAndroid;
  if (A && typeof A.share === 'function') { try { A.share(String(text), String(subject || '')); return true; } catch (e) { /* the sheet below */ } }
  if (navigator.share) {
    try { await navigator.share({ text: String(text) }); return true; }
    catch (e) { if (e && e.name === 'AbortError') return false; }
  }
  const t = encodeURIComponent(text);
  const way = (href, ic, label) => '<a class="sh-way" href="' + href + '" data-bs-close><i>' + ic + '</i><span>' + label + '</span></a>';
  const d = App.bsheet({ title: 'Share with', cls: 'qa pss-sheet sh-sheet', focus: false, body:
    '<div class="sh-ways">' + way('https://wa.me/?text=' + t, SI.wa, 'WhatsApp') + way('sms:?body=' + t, SI.sms, 'Messages') +
      way('mailto:?subject=' + encodeURIComponent(subject || 'RuPeace') + '&body=' + t, SI.mail, 'Email') +
      '<button type="button" class="sh-way" data-sh-cp><i>' + SI.copy + '</i><span>Copy</span></button></div>' });
  d.querySelector('[data-sh-cp]').onclick = async () => { const ok = await App.copyText(text); d.close2(); App.toast(ok ? 'Copied. Paste it anywhere.' : 'Could not copy.', !ok); };
  return true;
};

/** a QR code to point another phone's camera at */
App.qrSheet = ({ title, sub, link, foot, alt }) => {
  const d = App.bsheet({ title, cls: 'qa pss-sheet sh-sheet sh-qr', focus: false, body:
    (sub ? '<p class="pss-lead sh-c">' + sub + '</p>' : '') + '<div class="sh-code">' + App.qrSvg(link, { px: 232 }) + '</div>' +
    '<p class="sh-foot">' + esc(foot || link.replace(/^https?:\/\//, '')) + '</p>' +
    (alt ? '<button type="button" class="btn sh-wide" data-sh-alt>' + SI.share + '<span>' + esc(alt.label) + '</span></button>' : '') });
  if (alt) d.querySelector('[data-sh-alt]').onclick = () => { d.close2(); alt.run(); };
  return d;
};

/* Share RuPeace: only the download link, for friends and relatives who'd start their own family */
const APP_MSG = () => 'I use RuPeace to keep track of our family’s money: what’s left this month, bills, loans and savings. Free, and the data stays in your own Google Drive.\nGet it on Google Play (testers: 3 quick steps): ' + App.SITE + 'get';
App.shareApp = () => {
  const msg = APP_MSG();
  const d = App.bsheet({ title: 'Share RuPeace', cls: 'qa pss-sheet sh-sheet', focus: false, body:
    '<p class="pss-lead">For friends and family who’d use it on their own.' + (App.family ? ' To add someone to <b>your</b> family, use Invite family.' : '') + '</p>' +
    '<div class="sh-msg">' + esc(msg).replace(/\n/g, '<br>').replace(/(https:\/\/\S+)/, '<u>$1</u>') + '</div>' +
    '<button type="button" class="btn primary sh-wide" data-sh-go>' + SI.share + '<span>Share…</span></button>' +
    '<div class="sh-two"><button type="button" class="btn" data-sh-qr>' + SI.qr + '<span>Show QR code</span></button>' +
      '<button type="button" class="btn" data-sh-copy>' + SI.copy + '<span>Copy link</span></button></div>' });
  d.querySelector('[data-sh-go]').onclick = () => { d.close2(); App.share(msg, 'RuPeace'); };
  d.querySelector('[data-sh-copy]').onclick = async () => { const ok = await App.copyText(App.SITE + 'get'); App.toast(ok ? 'Link copied' : 'Could not copy.', !ok); };
  d.querySelector('[data-sh-qr]').onclick = () => { d.close2(); App.qrSheet({ title: 'Scan to get RuPeace', sub: 'Point the phone’s camera at the code.', link: App.SITE + 'get',
    alt: { label: 'Share another way', run: () => App.share(msg, 'RuPeace') } }); };
};

/* "Spouse joined your family": once per person, on the phones of everyone else in the family */
const SEEN = 'rp.joinSeen';
const joinedNote = o => {
  const ppl = (o && o.people) || [], me = App.me && App.me();
  const joined = ppl.filter(p => p.joined && p.invited && !(me && me.id === p.id));
  let seen = null; try { seen = JSON.parse(localStorage.getItem(SEEN) || 'null'); } catch (e) { seen = null; }
  const fresh = seen ? joined.filter(p => seen.indexOf(p.id) < 0) : [];
  if (!seen || fresh.length) { try { localStorage.setItem(SEEN, JSON.stringify(joined.map(p => p.id))); } catch (e) { /* ignore */ } }
  if (fresh.length) setTimeout(() => App.toast('✓ ' + fresh.map(p => p.name).join(' and ') + (fresh.length > 1 ? ' joined' : ' joined') + ' your family'), 600);
};
const load = App.loadOptions;
App.loadOptions = async () => { const o = await load(); try { joinedNote(o); } catch (e) { /* only a note */ } return o; };
})();
