/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — Support › Email us (Dec 2026): the first section on the Account page, free for everyone. It opens the
   person's own email app with a mail to RuPeace filled in (family code, app version, phone, "What happened:") and, when
   ticked, the app log. RuPeace sends nothing itself and keeps nothing.
   The subject's [RuPeace Support] tag and the shape of the body are read by the owner's support-mail script
   (support-mail/main.js): change them in both places. Switch: 'support' in features.js.
     App.support.row(arrow)   the section's card on the Account page
     App.support.open()       the sheet
     App.support.mail(log)    {to, subject, body, log} as it would be sent; App.support.link(mail) the mailto: for it */
(function () {
'use strict';
const App = window.App, esc = s => App.esc(s);
const TO = 'app.rupeace@gmail.com', SUBJECT = '[RuPeace Support] something isn’t working', FILE = 'rupeace-app-log.txt';
const LOG_IN_BODY = 12000;                                      // in the mail's own text (apps before 2.7.2): the newest lines that fit
const BELOW = '(App log below. Please write above this line.)';
const A = () => window.RuPeaceAndroid;
const can = () => { try { return JSON.parse(A().features()) || {}; } catch (e) { return {}; } };

/** "Samsung SM-A356E" from the app (2.7.2+), else the model in the WebView's own name */
function phone() {
  const p = String(can().phone || '').trim();
  if (p) return p;
  const m = /Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?[;)]/.exec(navigator.userAgent || '');
  return m && m[1].length > 1 && !/^wv$/.test(m[1]) ? m[1].trim() : '';
}
const android = () => { const m = /Android ([\d.]+)/.exec(navigator.userAgent || ''); return m ? 'Android ' + m[1] : ''; };
const version = () => { try { return A().appVersion() || ''; } catch (e) { return ''; } };

function mail(withLog) {
  const code = App.famCode ? App.famCode.get() : '';
  const about = ['App ' + (version() || '?'), phone(), android()].filter(Boolean).join(' · ');
  return { to: TO, subject: SUBJECT, body: (code ? 'Family code: ' + code + '\n' : '') + about + '\n\nWhat happened:\n',
    log: withLog && App.applog ? App.applog.shareText() : '' };
}
/** the log's top lines and as many of its newest lines as fit */
function newest(log, max) {
  if (log.length <= max) return log;
  const l = log.split('\n'), cut = l.indexOf('--') + 1, head = l.slice(0, cut).concat('(older lines left out)'), tail = [];
  let n = head.join('\n').length;
  for (let i = l.length - 1; i >= cut && n + l[i].length + 1 <= max; i--) { tail.unshift(l[i]); n += l[i].length + 1; }
  return head.concat(tail).join('\n');
}
const link = m => 'mailto:' + m.to + '?subject=' + encodeURIComponent(m.subject) +
  '&body=' + encodeURIComponent(m.body + (m.log ? '\n\n\n\n' + BELOW + '\n\n' + newest(m.log, LOG_IN_BODY) : ''));
function send(m) {
  if (can().mail && typeof A().email === 'function') {          // app 2.7.2+: the log goes as a file
    try { A().email(m.to, m.subject, m.body, m.log ? FILE : '', m.log); return; } catch (e) { /* the link below */ }
  }
  location.href = link(m);
}

async function open() {
  if (App.famCode) await App.famCode.ready();
  const m = mail(false), hasLog = !!App.applog;
  const d = App.bsheet({ title: 'Email us', cls: 'al-sheet su-mail', focus: false,
    hint: 'Your email app opens with this filled in. Write what happened and add your screenshots there.', body:
    '<pre class="al-pre">' + esc('To: RuPeace support\nSubject: ' + m.subject + '\n\n' + m.body.trimEnd()) + '</pre>' +
    (hasLog ? '<label class="su-log"><input type="checkbox" data-su-log checked><span><b>Add the app log</b><small>What the app did, and when. No bank messages, no amounts.</small></span></label>' : '') +
    '<div class="sy-foot"><button type="button" class="btn" data-bs-close>Cancel</button><button type="button" class="btn primary" data-su-go>Open email</button></div>' });
  d.querySelector('[data-su-go]').onclick = () => {
    const box = d.querySelector('[data-su-log]');
    const out = mail(!!(box && box.checked));
    d.close2();
    send(out);
  };
  return d;
}
const row = go => '<div class="ph-card ph-list"><button type="button" class="ph-row" data-su-open><span class="ic" style="--h:#3aaea3">' + App.ico('mail') +
  '</span><span class="nm"><b>Email us</b><span>Something not working? Tell us</span></span><span class="go">' + go + '</span></button></div>';
App.support = { row, open, mail, link };
})();
