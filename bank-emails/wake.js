/* RuPeace bank emails: is this email really from the bank, and what does it say was paid? Works on the phone; nothing leaves it.

   RPGmail.read(mail, banks)   mail = what the script copied: { from, subject, proof, reply, text }, and at (when it came, ms)
   gives one of
     { kind: 'pay', bank, dir: 'out'|'in', amount, last, card: 'credit'|'debit'|'', to, shop, vpa, date, time, ref, way, bal, back, bill, cash, said }
     { kind: 'unsure', bank, why }   really the bank's and about money, but it can't be read one way only: never guessed, a person looks
     { kind: 'skip', bank, why }     really the bank's, no money moved: a code, a statement, an offer, a failed or a coming payment
     { kind: 'fake', why }           not proven to be from a bank we know: never shown as a payment

   The rule: an amount counts only when the words right around it say that it moved ("Rs.250 is debited", "debited with INR 250"). "Will be debited",
   "has not been debited" and "win Rs.250" don't fit that. Two different amounts that moved = unsure.
   Part of gmail/ (gmail/README.md). It knows nothing of the rest of RuPeace. Tests: google/test/gmail_read.js */
(function (root) {
  'use strict';
  var DAY = 864e5;

  /* ---------- 1. is it really the bank? ---------- */
  /** the one address in From; '' when there is none, or more than one */
  function address(from) {
    var s = String(from || '').replace(/"(?:[^"\\]|\\.)*"/g, ' ').trim(), m = /^[^<>,;]*<\s*([^<>\s]+)\s*>$/.exec(s) || /^([^<>\s,;]+)$/.exec(s);
    return m && /^[^@]+@[^@]+$/.test(m[1]) ? m[1].toLowerCase() : '';
  }
  /** Gmail's own verdict on the sender ("Authentication-Results: mx.google.com; ... dmarc=pass ... header.from=bank") */
  function proven(proof, domain, own) {
    var s = String(proof || '').replace(/"(?:[^"\\]|\\.)*"/g, ' ').replace(/\s+/g, ' '), was;
    do { was = s; s = s.replace(/\([^()]*\)/g, ' '); } while (s !== was);                      // what a sender can write is in quotes and brackets
    var parts = s.split(';').map(function (p) { return p.trim().toLowerCase(); });
    if (!/^mx\.google\.com( |$)/.test(parts[0])) return false;
    var val = function (p, k) { var m = new RegExp('(?:^| )' + k.replace('.', '\\.') + '=([^ ]+)').exec(p); return m ? m[1] : ''; };
    var dm = parts.filter(function (p) { return /^dmarc=/.test(p); });
    if (dm.length > 1) return false;
    if (dm.length) return val(dm[0], 'dmarc') === 'pass' && val(dm[0], 'header.from') === domain;
    return parts.some(function (p) {                                                             // a bank that has not set DMARC up: its signature, from its own domain
      var d = (val(p, 'header.i') || val(p, 'header.d')).replace(/^.*@/, '');
      return /^dkim=pass( |$)/.test(p) && own.indexOf(d) >= 0 && (d === domain || domain.slice(-d.length - 1) === '.' + d);
    });
  }
  function bankOf(mail, banks) {
    var a = address(mail.from), b = ((banks && banks.banks) || []).filter(function (x) { return x.from.some(function (f) { return f.a === a; }); })[0];
    if (!b) return { why: 'address' };
    if (!proven(mail.proof, a.split('@')[1], b.domains || [])) return { why: 'proof' };
    if (mail.reply || /^\s*(re|fwd?)\s*:/i.test(mail.subject || '')) return { why: 'reply' };
    return { bank: b };
  }

  /* ---------- 2. the text, sentence by sentence ---------- */
  var FOOT = 'if (?:this|you|the|not|it|any)\\b|in case\\b|not you\\b|not done by you|(?:warm |best |kind )?regards\\b|sincerely\\b|for (?:any|more|further|queries|details|assistance)\\b|to (?:block|report|dispute|know more|unsubscribe)\\b|(?:please|kindly)\\b(?! (?:note|be informed|find))|call (?:us|on|our|[0-9])|sms block|never share|(?:do not|don\'t|we never)\\b|this is an? (?:auto|system|computer)|disclaimer|copyright|\\u00a9|terms (?:and|&) conditions|note\\s*:|important\\s*:|important information|customer (?:care|service)|click here|visit\\b|download\\b|follow us';
  var FOOT_AT = new RegExp('^(?:' + FOOT + ')', 'i'), FOOT_IN = new RegExp('([.!?)]|\\n)\\s*(?=(?:' + FOOT + '))', 'gi');
  function tidy(t) {
    return String(t || '').replace(/\r/g, '').replace(/[\u00a0\u2000-\u200a\u202f\u3000]/g, ' ').replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, '').replace(/[ \t]+/g, ' ');
  }
  /** its sentences, without the small print ("If not done by you, call…", "Never share your OTP") */
  function sentences(subject, text) {
    var out = [], add = function (s) { s = s.replace(/\s+/g, ' ').trim(); if (s && !FOOT_AT.test(s)) out.push(s); };
    add(tidy(subject).replace(/\n/g, ' '));
    tidy(text).replace(FOOT_IN, '$1\u0001').split('\u0001').forEach(function (p) {
      p.replace(/\s+/g, ' ').replace(/(\b(?:rs|no|a\/c|ac|acct|ref|mr|mrs|ms|dr|st|m\/s|avl|avbl|bal|txn|amt|pvt|ltd|co|inc))\.(?= )/gi, '$1\u0002')
        .split(/[.!?] +(?=\S)|; +/).forEach(function (s) { add(s.replace(/\u0002/g, '.')); });
    });
    return out;
  }
  /** "Merchant Name:" and its value, on the same line or the next one (Axis writes a table) */
  function table(text) {
    var f = {}, lines = tidy(text).split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    lines.forEach(function (l, i) {
      var m = /^([A-Za-z][A-Za-z &./]{1,38}?)\s*:\s*(.*)$/.exec(l); if (!m) return;
      var v = m[2] || lines[i + 1] || '', k = m[1].toLowerCase().replace(/\s+/g, ' ');
      if (v && !/^[A-Za-z][A-Za-z &./]{1,38}:$/.test(v) && !(k in f)) f[k] = v.slice(0, 120);
    });
    return f;
  }
  function pick(f, re) { for (var k in f) if (re.test(k)) return f[k]; return ''; }

  /* ---------- 3. the amount that moved ---------- */
  var MONEY = '(?:\\brs\\.?|\\binr|\\u20b9|\\brupees)\\s*:?\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)(?![0-9]|[.,][0-9]|\\s*(?:lakhs?|lacs?|crores?|cr|k|l)\\b)(?:\\s*/-)?';
  var OUT = 'debited|spent|withdrawn|paid|sent|deducted|charged|transferred', IN = 'credited|received|deposited|refunded|reversed|added';
  var BE = '(?:(?:is|was|has|have|been|successfully|just|now|got|being)\\s+){0,5}';
  var AFTER = new RegExp('^\\s*(?:(?:from|to|towards|in|on|at|by|for|via)\\s[^.;]{1,70}?\\s(?:is|was|has been)\\s+(?:successfully\\s+)?|(?:cash ?back|interest|refund|salary|dividend)?\\s*' + BE + ')(' + OUT + '|' + IN + ')\\b(?!\\s+(?:if|when|on spending|once|after)\\b)', 'i');
  var BEFORE = new RegExp('\\b(' + OUT + '|' + IN + ')\\s*(?:with|by|for|of|:|-)?\\s*(?:(?:an?|the|your)?\\s*(?:amount|sum|payment)\\s+of\\s+)?$', 'i');
  var NOUN = /\b(transaction|txn|purchase|payment|withdrawal|transfer|refund|reversal|deposit|credit|debit)\s+(?:of|for)\s+$/i;
  var THANKS = /\bthank(?:s| you) for (?:using|the use of) your\b.{0,60}\bcard\b.{0,30}\bfor\s+$/i;
  var NOT_MOVED = /\b(will|would|shall|to|can|may|could|should|must) be\s*$|\b(will|would|shall|can|may|could|not|never|to|n't|n\u2019t)\s+(?:be\s+|been\s+|get\s+)?$/i;
  var DREAM = /\b(get|win|earn|avail|enjoy|save|up ?to|if|when|eligible|offers?|voucher|requested|request|requesting|min(?:imum)?|attempt(?:ed)?|otp|scheduled|upcoming)\b/i;
  var KEPT = /\b(bal|balance|avl|avbl|available|limit|outstanding|due|dues|charges?|fees?|gst)\b[^0-9]{0,25}$/i;
  var DONE = /\b(made|done|successful|successfully|processed|completed|used)\b/i;
  function num(s) { var v = Number(String(s).replace(/,/g, '')); return v > 0 && v < 1e9 ? v : 0; }

  /** every amount that a sentence says has moved: [{ amount, dir, s, back }] */
  function moved(list) {
    var got = [];
    list.forEach(function (s) {
      var re = new RegExp(MONEY, 'gi'), m;
      while ((m = re.exec(s))) {
        var v = num(m[1]), pre = s.slice(0, m.index), post = s.slice(m.index + m[0].length), b, a, n, w = '';
        if (!v || KEPT.test(pre)) continue;
        b = BEFORE.exec(pre); a = AFTER.exec(post); n = NOUN.exec(pre);
        if (b) { if (NOT_MOVED.test(pre.slice(0, b.index))) continue; w = b[1]; }
        else if (a) w = a[1];
        else if (n && DONE.test(s) && !/\b(will|not|to) be\b|\bnot (?:been )?\w+/i.test(s)) w = /^(refund|reversal|deposit|credit)$/i.test(n[1]) ? 'credited' : 'debited';
        else if (THANKS.test(pre)) w = 'debited';
        if (!w) continue;
        if (DREAM.test(pre.replace(/\b(?:at|to|from|by|towards|vpa)\s+\S.*$/i, ''))) continue;    // a shop called "WIN STORES" is no prize
        var back = /\b(refund\w*|revers\w*|credited back)\b/i.test(s.slice(Math.max(0, m.index - 60), m.index + m[0].length + 90));
        if (back && /\b(?:will|would|shall|to) (?:be|have been|get) (?:refund|revers|credited)/i.test(s)) { got.push({ amount: v, dir: 'out', s: s, later: true }); continue; }
        got.push({ amount: v, dir: back || new RegExp('^(?:' + IN + ')$', 'i').test(w) ? 'in' : 'out', s: s, back: back });
      }
    });
    return got;
  }
  /** the same from a table: "Amount Debited: INR 250.00", or an amount under a "debit alert" */
  function fromTable(f, subject) {
    for (var k in f) {
      if (!/\bamount\b/.test(k) || /due|limit|balance|outstanding|minimum/.test(k)) continue;
      var m = new RegExp('^' + MONEY.replace(/\\b/g, '') + '$', 'i').exec(f[k].trim()) || /^([0-9][0-9,]*\.[0-9]{2})$/.exec(f[k].trim()), t = /debited|spent|paid|withdrawn/.test(k) ? 'out' : /credited|received/.test(k) ? 'in' : '';
      if (!t && /\bfail|declin|reject|unsuccessful|otp\b/i.test(subject)) continue;
      if (!t) t = /\bdebit(?:ed)? (?:transaction )?alert|\bdebited\b|\bspent\b/i.test(subject) ? 'out' : /\bcredit(?:ed)? (?:transaction )?alert|\bcredited\b/i.test(subject) ? 'in' : '';
      if (m && t && num(m[1])) return { amount: num(m[1]), dir: t, s: '', back: false };
    }
    return null;
  }

  /* ---------- 4. the rest of it ---------- */
  var DIG = '(?:ending|ends)?\\s*(?:with|in)?\\s*[x*.\\u2022\\s:-]*([0-9]{2,18})\\b(?![/-][0-9])', ACC = '(?:\\ba/?c|\\bacct|\\baccount|\\bcard)\\.?\\s*(?:(?:no|number)\\b\\.?\\s*:?\\s*)?' + DIG;
  function last(m) { var d = m[m.length - 1]; return d.length > 4 ? d.slice(-4) : d; }
  function account(s, f) {
    var m = new RegExp('\\byour\\b[^.;]{0,40}?' + ACC, 'i').exec(s) || new RegExp(ACC, 'i').exec(s), r = { last: '', card: '' };
    if (m) r.last = last(m);
    else { var v = pick(f, /^(a\/c|acct|account|card|credit card|debit card)( (no|number))?\.?$/); if ((m = /([0-9]{2,18})$/.exec(v.trim()))) r.last = last(m); }
    var around = m && m.index != null ? s.slice(Math.max(0, m.index - 20), m.index + m[0].length) : s;
    var c = /\b(credit|debit)\s*card\b/i.exec(around) || (f && /\b(credit|debit)\s*card\b/i.exec(Object.keys(f).join(' ')));
    if (c) r.card = c[1].toLowerCase();
    return r;
  }
  /** the other account, when both are printed: "...debited from your account ending 1234 and credited to the account ending 5678" */
  function other(s, dir) {
    var m = new RegExp(dir === 'out' ? '\\b(?:credited to|to)\\s+(?:the\\s+|beneficiary\\s+)?' + ACC : '\\bfrom\\s+(?:the\\s+)?' + ACC, 'i').exec(s);
    return m ? last(m) : '';
  }
  var MONTHS = 'janfebmaraprmayjunjulaugsepoctnovdec', MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
  function ymd(y, m, d) {
    y = Number(y); m = Number(m); d = Number(d); if (y < 100) y += 2000;
    var t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : '';
  }
  function india(at) { return new Date(Number(at) + 5.5 * 3600e3).toISOString(); }
  /** the day it says it happened; the day the email came when it says none, or one that can't be right */
  function when(s, at) {
    var came = india(at).slice(0, 10), all = [], m, re, mon = function (x) { return MONTHS.indexOf(x.toLowerCase()) / 3 + 1; };
    re = /\b([0-9]{4})-([0-9]{2})-([0-9]{2})\b/g; while ((m = re.exec(s))) all.push([m.index, ymd(m[1], m[2], m[3])]);
    re = /\b([0-9]{1,2})[-/.]([0-9]{1,2})[-/.]([0-9]{4}|[0-9]{2})\b/g; while ((m = re.exec(s))) all.push([m.index, ymd(m[3], m[2], m[1])]);
    re = new RegExp('\\b([0-9]{1,2})(?:st|nd|rd|th)?[-/ ]?' + MON + '[-/, ]+([0-9]{4}|[0-9]{2})\\b', 'gi'); while ((m = re.exec(s))) all.push([m.index, ymd(m[3], mon(m[2]), m[1])]);
    re = new RegExp('\\b' + MON + ' ([0-9]{1,2})(?:st|nd|rd|th)?,? ([0-9]{4})\\b', 'gi'); while ((m = re.exec(s))) all.push([m.index, ymd(m[3], mon(m[1]), m[2])]);
    all = all.filter(function (x) { var gap = (Date.parse(came) - Date.parse(x[1])) / DAY; return x[1] && gap >= 0 && gap <= 10; }).sort(function (a, b) { return a[0] - b[0]; });
    var t = /\b([01]?[0-9]|2[0-3]):([0-5][0-9])(?::[0-5][0-9])?\s*(am|pm)?\b/i.exec(s), h = t ? Number(t[1]) : 0;
    if (t && t[3] && h <= 12) h = h % 12 + (/pm/i.test(t[3]) ? 12 : 0);
    return { said: all.length > 0, date: all.length ? all[0][1] : came, time: t ? ('0' + h).slice(-2) + ':' + t[2] : '' };
  }
  function reference(s) {
    var m = /\b(?:upi|imps)\s*[\/:]\s*(?:[a-z0-9]{1,6}\/)?([0-9]{12})\b/i.exec(s) || /\b(?:ref(?:erence)?|rrn|utr)\b(?:\s*(?:no|number|id|is))*\.?\s*[:.-]?\s*(?:is\s+)?([0-9]{12}|[a-z]{4}[a-z0-9]{8,18})\b/i.exec(s);
    return m && /[0-9]{5}/.test(m[1]) ? m[1].toUpperCase() : '';
  }
  function way(s, card, atm) {
    var m; if (atm) return 'ATM'; if (/\bupi\b|\bvpa\b/i.test(s)) return 'UPI';
    if ((m = /\b(neft|imps|rtgs)\b/i.exec(s))) return m[1].toUpperCase();
    if (/\b(n?ach|ecs|e-?mandate|auto ?pay|standing instruction)\b/i.test(s)) return 'Autopay';
    return card === 'credit' ? 'CREDIT' : card === 'debit' ? 'DEBIT' : 'Bank';
  }

  /* the shop or person; cleaned the way bank texts are, so the same shop gets the same name */
  var END = '(?=\\s+on\\b\\s*(?:[0-9]|' + MON.replace('(', '(?:') + ')|\\s+at\\s+[0-9]|\\s+(?:via|using|through|dated|ref|upi|avl|and|has|is|was|from|with|credited)\\b|\\s+(?:in|to)\\s+your\\b|\\s+[0-9]{1,2}[-/]|[,;()]|\\.\\s|\\.?$)', NAME = '([a-z0-9][a-z0-9 .&\'_*/-]{1,60}?)';
  var VPA = new RegExp('\\b([a-z0-9][a-z0-9._-]{1,60})@([a-z][a-z0-9]{1,20})\\b(?!\\.[a-z]|-|@)(?:\\s*\\(([^()]{2,60})\\)|\\s+(?!on\\b|via\\b|using\\b|and\\b|has\\b|is\\b|ref\\b|upi\\b)' + NAME + END + ')?', 'i');
  var NO_NAME = /^(rs|inr|your|the|a|an|a\/c|ac|acct|account|card|vpa|upi|neft|imps|rtgs|bank|x+[0-9]*|this|which|our|us|you|hdfc bank|axis bank|icici bank|sbi)(\s|$)|^[0-9 .\/-]+$/i;
  function clean(p) {
    p = String(p || '').replace(/^\s*(?:n?ach|ecs|si)[\s-]*(?:dr|cr|debit|credit)?[\s-]+/i, '').replace(/[^A-Za-z0-9 .&'_*/-]/g, ' ').replace(/\b(upi|ref|txn|imps|neft|rtgs|on|via|the|pvt|ltd|limited|private|india|ind|payment|payments|services|technologies|tech|pay|com|www|in)\b/gi, ' ')
      .replace(/[0-9*_/]+/g, ' ').replace(/(^|\s)[.&'-]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').replace(/^[ .'-]+|[ .'-]+$/g, '');
    if (p.length < 2) return '';
    return p.slice(0, 28).trim().split(' ').map(function (w) { return w.length > 1 && w.length <= 3 && w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }).join(' ');
  }
  function shop(s, all, f, dir) {
    var v = VPA.exec(s) || VPA.exec(all), r = { shop: '', vpa: '' }, i, m;
    if (v) { r.vpa = (v[1] + '@' + v[2]).toLowerCase(); r.shop = clean(v[3] || v[4] || '') || clean(v[1].replace(/[._-]+/g, ' ')); if (r.shop) return r; }
    var t = pick(f, /^(merchant|payee|beneficiary|paid to|remitter|payer|sender)( name)?$/); if (t && (r.shop = clean(t))) return r;
    var info = pick(f, /^(transaction )?(info|details|remarks|narration)$/) || ((m = /\binfo\s*[:-]\s*([^,;]{2,80})/i.exec(all)) ? m[1] : '');
    if (info) { m = info.split('/').filter(function (x) { return /[a-z]{2}/i.test(x) && !/^(upi|imps|neft|rtgs|p2[am]|cr|dr|ach|nach|[a-z]{4}[a-z]?[0-9]{5,})/i.test(x.trim()); }); if (m.length && (r.shop = clean(m[0].replace(/\.\s.*$/, '')))) return r; }
    if (dir === 'out' && (m = /[;.] ([a-z][a-z0-9 .&'-]{1,40}?) credited\b/i.exec(all)) && !NO_NAME.test(m[1]) && (r.shop = clean(m[1]))) return r;
    var tries = dir === 'out' ? ['at', 'towards', 'to'] : ['by', 'from', 'at', 'towards'];
    for (i = 0; i < tries.length; i++) {
      var re = new RegExp('\\b' + tries[i] + '\\s+(?:m/s\\.?\\s+)?' + NAME + END, 'gi');
      while ((m = re.exec(s))) { if (!NO_NAME.test(m[1]) && (r.shop = clean(m[1]))) return r; re.lastIndex = m.index + 3; }
    }
    return r;
  }

  /* ---------- 5. nothing moved: why ---------- */
  var SKIPS = [['code', /\botp\b|one[- ]?time (?:password|passcode|pin)|verification code/i], ['statement', /\be?-?statement\b/i], ['mandate', /\b(mandate|auto ?pay|standing instruction)\b/i],
    ['coming', /\b(?:will|shall|to) be (?:auto[- ]?)?(?:debited|deducted|charged|credited|paid)\b|\b(?:is|are|amount|payment) due\b|\bdue (?:date|on|by)\b|\bupcoming\b|\breminder\b|\brequested\b/i],
    ['failed', /\b(declined|failed|failure|unsuccessful|rejected|cancelled|could not|not been|not processed)\b/i],
    ['offer', /\b(offers?|win|earn|avail|voucher|pre-?approved|apply|eligible|up ?to|reward points|cashback|sale)\b/i], ['limit', /\blimit\b/i], ['balance', /\bbal(?:ance)?\b/i]];
  var FAILED = SKIPS[4][1];
  function skipped(all) { for (var i = 0; i < SKIPS.length; i++) if (SKIPS[i][1].test(all)) return SKIPS[i][0]; return ''; }

  function differ(list, f) { var seen = ''; return list.some(function (g) { var v = f(g); if (!v) return false; if (seen && v !== seen) return true; seen = v; return false; }); }

  function read(mail, banks) {
    mail = mail || {};
    var who = bankOf(mail, banks); if (!who.bank) return { kind: 'fake', why: who.why };
    var bank = who.bank.id, no = function (kind, why) { return { kind: kind, bank: bank, why: why }; };
    var subject = String(mail.subject || ''), list = sentences(subject, mail.text), all = list.join('. '), f = table(mail.text);
    if (/\bstatement\b/i.test(subject)) return no('skip', 'statement');
    var got = moved(list), t = got.length ? null : fromTable(f, subject);
    if (t) got = [t];
    if (!got.length) {
      var why = skipped(all); if (why) return no('skip', why);
      if (/\b(usd|eur|gbp|aed|sgd|aud|cad|jpy|thb)\s*[0-9]|[$\u20ac\u00a3]\s*[0-9]/i.test(all) && new RegExp('\\b(?:' + OUT + '|' + IN + '|used)\\b', 'i').test(all)) return no('unsure', 'foreign');
      return new RegExp(MONEY, 'i').test(all) ? no('unsure', 'wording') : no('skip', 'nothing');
    }
    var one = got[got.length - 1];                                                             // the body's sentence says more than the subject
    got.forEach(function (g) { if (g.s.length > one.s.length) one = g; });
    if (got.some(function (g) { return g.amount !== one.amount || g.dir !== one.dir; })) return no('unsure', 'two');
    if (FAILED.test(all) || got.some(function (g) { return g.later; })) return no('unsure', 'failed');
    if (differ(got, function (g) { return (/\b[0-9]{1,2}:[0-9]{2}\b/.exec(g.s) || [''])[0]; }) || differ(got, function (g) { return reference(g.s); })) return no('unsure', 'two');   // the same amount, twice
    var acc = account(one.s, f), rest = all; if (!acc.last) acc = account(all, f);
    var ref = reference(one.s) || reference(all) || reference(Object.keys(f).map(function (k) { return f[k]; }).join(' ')), sh = shop(one.s, all, f, one.dir);
    if (!acc.last && !ref && !sh.vpa) return no('unsure', 'account');                          // a bank always says which account
    var table_ = Object.keys(f).map(function (k) { return f[k]; }).join(' '), places = [one.s, table_, all].map(function (x) { return when(x, mail.at || Date.now()); });
    var d = { date: (places.filter(function (x) { return x.said; })[0] || places[0]).date, time: places.reduce(function (a, x) { return a || x.time; }, '') };
    var atm = one.dir === 'out' && /\batm\b|\bcash withdraw|\bwithdrawn\b/i.test(all), cash = one.dir === 'in' && /\b(?:in|by|through|of) cash\b|\bcash (?:deposit|deposited)\b/i.test(one.s), bill = one.dir === 'in' && acc.card === 'credit' && !one.back && /\bpayment\b|\breceived\b/i.test(one.s);
    var bal = new RegExp('\\bbal(?:ance)?\\b[^0-9]{0,40}?' + MONEY, 'i').exec(rest), tr = other(one.s, one.dir);
    return { kind: 'pay', bank: bank, dir: one.dir, amount: one.amount, last: acc.last, card: acc.card, to: tr === acc.last ? '' : tr, shop: atm ? 'ATM' : bill ? '' : sh.shop, vpa: sh.vpa,
      date: d.date, time: d.time, ref: ref, way: way(one.s + ' ' + all + ' ' + table_, acc.card, atm), bal: bal ? Number(bal[1].replace(/,/g, '')) : null, back: one.back, bill: bill, cash: cash, said: one.s.replace(/[<>=]/g, ' ').slice(0, 300) };
  }

  /** every address the script should look at */
  function addresses(banks) { return ((banks && banks.banks) || []).reduce(function (a, b) { return a.concat(b.from.map(function (f) { return f.a; })); }, []); }

  /* ---------- 4. what was read, as a payment that waits, in the shape of a text's: the app (queue.js) and the page that runs while it is closed (wake/) ---------- */
  var WAY = { UPI: 'upi', ATM: 'atm', NEFT: 'neft', IMPS: 'imps', RTGS: 'rtgs', Autopay: 'auto-debit', CREDIT: 'credit card', DEBIT: 'debit card' };
  /** p: what read() gave; at: when the email came; name: the bank's name */
  function item(p, at, name) {
    var came = new Date(at + 198e5).toISOString().slice(0, 10), ts = p.time ? Date.parse(p.date + 'T' + p.time + ':00+05:30') : p.date === came ? at : Date.parse(p.date + 'T12:00:00+05:30');
    return { ts: ts > 0 ? Math.min(ts, at) : at, timed: !!p.time, date: p.date, amount: p.amount, dir: p.dir, type: p.dir === 'out' ? 'expense' : 'income', payee: p.shop || '', vpa: p.vpa || '', ref: p.ref || '', last4: p.last || '', card: !!p.card, bal: p.bal,
      body: [String(p.said || ''), WAY[p.way], p.back ? 'refund' : ''].filter(Boolean).join(' '), core: name || '' };
  }
  /** the account these last digits name: at the bank that wrote; else one nobody said the bank of. More than one: null, and the person is asked.
   *  list: the open accounts, [{id, kind, bank, digits: [..]}], bank as App.alerts.banks() has it */
  function account_(list, d, bank, credit) {
    var at = list.filter(function (a) { return a.bank === bank; }), kind = function (l) { return l.filter(function (a) { return (a.kind === 'card') === credit; }); };
    if (!d) { var k = kind(at); return k.length === 1 ? k[0] : null; }
    var ends = function (a) { return a.digits.filter(function (x) { return x.length >= 3 && (x.slice(-d.length) === d || d.slice(-x.length) === x); }); };
    var one = function (l) {
      if (l.length > 1) { var s = l.filter(function (a) { return ends(a).indexOf(d) >= 0; }); if (s.length) l = s; }
      if (l.length > 1) l = kind(l);
      return l.length === 1 ? l[0] : null; };
    var near = at.filter(function (a) { return ends(a).length; });
    return near.length ? one(near) : one(list.filter(function (a) { return /^a:/.test(a.bank) && ends(a).length; }));
  }

  root.RPGmail = { read: read, addresses: addresses, address: address, item: item, account: account_ };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.RPGmail;
})(typeof window !== 'undefined' ? window : globalThis);

/* RuPeace bank emails: the private Sheet "RuPeace bank emails (private)", RuPeace's side of it. Part of gmail/ (README.md).
   RuPeace makes it with the Drive access it already has (only files it makes), so nobody but the person can open it.
   io.g(method, url, body) = one request to Google (drive.js); io.keep = {get(k), set(k, v)}: this phone's own notes.
     RPGmailSheet(io).ready(from)   finds or makes the Sheet, writes which addresses to look for -> {id, on}; on: the script runs already
                                    (another phone of the same person set it up), so nothing of it is stopped or replaced
                    .change(from, gone)   these addresses from now on, those in gone no longer; what another phone added stays
                    .box()          {rows: [{id, at, mail: {from, subject, proof, reply, text, at}}], done: {id: how}}; a row that can't be read is left out
                    .status()       {state: 'on' | 'error' | 'nobanks' | 'stopped' | 'waiting', at, why, v}; waiting: the script hasn't run yet
                    .done(list)     [[id, how]]: these are handled (how: done, ignored, merged): the script takes them out of the Sheet, and
                                    the person's other phones know it
                    .bell(me, x)    this phone (me: its own word) wants to be woken when an email came: x = {u: RuPeace's Google script, t: its
                                    push code, s: the seal on it}; null: no longer. The person's other phones stay
                    .off()          tells the script to stop and tidy up after itself
                    .bin()          the Sheet to the Drive bin (with the script inside it), and forgets it
   Only a Sheet that is the person's own and shared with nobody is ever used: whoever can edit it can change the script inside it. */
(function (root) {
'use strict';
const SH = 'https://sheets.googleapis.com/v4/spreadsheets', DR = 'https://www.googleapis.com/drive/v3/files', enc = encodeURIComponent;
const NAME = 'RuPeace bank emails (private)', TABS = ['Settings', 'Done', 'Inbox', 'Status'], MARK = 'bankemails', KEY = 'sheet', TURN = 'turn', ROWS = 1000, HOW = ['done', 'ignored', 'merged'];
const ID = /^[\w-]{20,120}$/, MAIL = /^m[\w-]{6,40}$/, DAY = 864e5;

function Sheet(io) {
  const g = io.g, at = id => SH + '/' + id;
  const need = () => { const id = io.keep.get(KEY); if (!ID.test(id || '')) throw Object.assign(new Error('Bank emails isn’t set up yet.'), { code: 'nosheet' }); return id; };
  const many = async ranges => ((await g('GET', at(need()) + '/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&' + ranges.map(r => 'ranges=' + enc(r)).join('&'))).valueRanges || []).map(r => r.values || []);
  const read = async range => (await g('GET', at(need()) + '/values/' + enc(range) + '?valueRenderOption=UNFORMATTED_VALUE')).values || [];

  const alone = f => { if (f.shared !== false) throw Object.assign(new Error('Your private Sheet is shared with someone. Stop sharing it in Google Drive first.'), { code: 'shared' }); return f.id; };
  /** the one on this phone's notes, if it is still there and this person's own; else one they made before (another phone); else none */
  async function find() {
    const id = io.keep.get(KEY);
    if (ID.test(id || '')) {
      try { const f = await g('GET', DR + '/' + id + '?fields=id,trashed,ownedByMe,shared'); if (f.id && !f.trashed && f.ownedByMe === true) return alone(f); }
      catch (e) { if (e.status !== 404) throw e; }                                    // no internet is not "gone": never a second Sheet for that
    }
    const q = "appProperties has { key='rupeace' and value='" + MARK + "' } and trashed=false and 'me' in owners";
    const r = await g('GET', DR + '?q=' + enc(q) + '&spaces=drive&fields=' + enc('files(id,ownedByMe,shared)') + '&orderBy=createdTime');
    const f = (r.files || []).find(x => x.ownedByMe === true); return f ? alone(f) : '';
  }
  async function make() {
    const id = (await g('POST', SH, { properties: { title: NAME, timeZone: 'Asia/Kolkata' }, sheets: TABS.map((title, index) => ({ properties: { title, index, gridProperties: { rowCount: ROWS, columnCount: 3 } } })) })).spreadsheetId;
    try { await g('PATCH', DR + '/' + id + '?fields=id', { appProperties: { rupeace: MARK }, description: 'Made by RuPeace. Only you can open it.', writersCanShare: false }); }
    catch (e) { try { await g('PATCH', DR + '/' + id + '?fields=id', { trashed: true }); } catch (x) { /* stays, empty */ } throw e; }   // without its mark it would never be found again
    return id;
  }
  async function settings(rows) {
    await g('POST', at(need()) + '/values:batchUpdate', { valueInputOption: 'RAW', data: [{ range: 'Settings!A1:B3', values: rows }] });
  }
  const tidy = from => [...new Set((from || []).map(x => String(x).trim().toLowerCase()))].filter(x => /^([a-z0-9._+-]+@)([a-z0-9-]+\.)+[a-z]{2,}$/.test(x));
  const list0 = v => { let l = null; try { l = JSON.parse(v); } catch (e) { /* half written */ } return tidy(Array.isArray(l) ? l : []); };
  /** does the script run at this moment, for the setup that Settings speaks of? */
  async function runs() {
    const [s, st] = await many(['Settings!A1:B4', 'Status!A1:C1']), set = Object.fromEntries(s.map(r => [r[0], r[1]])), r = st[0] || [];
    let x = {}; try { x = JSON.parse(r[2]) || {}; } catch (e) { /* half written */ }
    return r[0] === 'status' && (x.state === 'on' || (x.state === 'nobanks' && Number(x.since) > 0)) && Date.now() - Number(r[1]) < 36e5 && String(set.stop || '') !== '1' && String(x.turn || '') === String(set.turn || '');
  }
  async function change(from, gone) {
    const out = new Set(tidy(gone)), was = (await read('Settings!A1:B1'))[0] || [];
    await g('PUT', at(need()) + '/values/' + enc('Settings!A1:B1') + '?valueInputOption=RAW', { values: [['from', JSON.stringify([...new Set(list0(was[1]).filter(a => !out.has(a)).concat(tidy(from)))])]] });
  }
  return {
    ready: async from => {
      const list = tidy(from);
      if (!list.length) throw new Error('No bank addresses to look for.');
      const id = await find() || await make();
      const kept = io.keep.get(KEY); io.keep.set(KEY, id);
      if (kept !== id && await runs()) { await change(list); return { id, on: true }; }        // this phone joins one that is on
      await settings([['from', JSON.stringify(list)], ['label', 'RuPeace'], ['stop', '']]);
      return { id, on: false };
    },
    /** the addresses changed while it is on; none left: the script waits */
    change,
    box: async () => {
      const [inbox, done] = await many(['Inbox!A1:C', 'Done!A1:C']);
      return { done: Object.fromEntries(done.filter(r => MAIL.test(r[0])).map(r => [r[0], HOW.includes(r[2]) ? r[2] : 'merged'])),   // an old line: how isn't known
        rows: inbox.map(r => {
          try { const m = JSON.parse(r[2]), when = Number(r[1]); return MAIL.test(r[0]) && when > 0 && m && typeof m === 'object' ? { id: r[0], at: when, mail: Object.assign({}, m, { at: when }) } : null; } catch (e) { return null; }
        }).filter((x, i, all) => x && all.findIndex(y => y && y.id === x.id) === i) };
    },
    status: async () => {
      const r = (await read('Status!A1:C1'))[0];
      if (!r || r[0] !== 'status') return { state: 'waiting', at: 0, why: '', v: 0 };
      let x = {}; try { x = JSON.parse(r[2]) || {}; } catch (e) { /* half written */ }
      const turn = io.keep.get(TURN), old = turn && x.state !== 'stopped' && String(x.turn || '') !== turn;       // what the script said before it was last turned off
      return { state: old ? 'waiting' : ['on', 'error', 'nobanks', 'stopped'].includes(x.state) ? x.state : 'error', at: Number(r[1]) || 0, why: String(x.why || ''), v: Number(x.v) || 0, since: Number(x.since) || 0, n: Number(x.n) || 0 };
    },
    /* two phones may write at the same moment: new lines are only added below the others (Google keeps both), and the old ones are
       cleared away only now and then. A line lost in that moment is written again by its own phone (queue.js) */
    done: async list => {
      const mine = [...new Map((list || []).filter(x => Array.isArray(x) && MAIL.test(x[0]) && HOW.includes(x[1]))).entries()]; if (!mine.length) return 0;
      const id = need(), raw = await read('Done!A1:C'), had = raw.filter(r => MAIL.test(r[0])), known = new Set(had.map(r => r[0]));
      const add = mine.filter(x => !known.has(x[0])).map(([x, how]) => [x, Date.now(), how]).slice(-(ROWS - 100));
      if (!add.length) return mine.length;
      if (raw.length + add.length <= ROWS / 2) await g('POST', at(id) + '/values/' + enc('Done!A1:C1') + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { values: add });
      else {
        const all = had.filter(r => Number(r[1]) > Date.now() - 20 * DAY).map(r => [r[0], r[1], r[2] || '']).concat(add).slice(-(ROWS - 100)), len = Math.max(ROWS, raw.length);   // older than the script's 14 days: not needed any more
        await g('POST', at(id) + '/values:batchUpdate', { valueInputOption: 'RAW', data: [{ range: 'Done!A1:C' + len, values: Array.from({ length: len }, (_, i) => all[i] || ['', '', '']) }] });
      }
      return mine.length;
    },
    bell: async (me, x) => {
      const row = (await read('Settings!A5:B5'))[0] || []; let l = [];
      try { l = JSON.parse(row[1]).l; } catch (e) { /* none yet */ }
      l = (Array.isArray(l) ? l : []).filter(p => p && typeof p.p === 'string' && p.p !== me);
      if (x) l.push({ p: me, t: x.t, s: x.s }); else if (!row.length) return;
      await g('PUT', at(need()) + '/values/' + enc('Settings!A5:B5') + '?valueInputOption=RAW', { values: [['wake', l.length ? JSON.stringify({ u: x ? x.u : JSON.parse(row[1]).u, l: l.slice(-5) }) : '']] });
    },
    off: async () => {                                                                 // turn: which Turn off this was, so a Set up right after it still starts afresh
      const turn = 't' + Date.now();
      await g('PUT', at(need()) + '/values/' + enc('Settings!A3:B4') + '?valueInputOption=RAW', { values: [['stop', '1'], ['turn', turn]] });
      io.keep.set(TURN, turn);
    },
    bin: async () => {
      const id = need();
      try { await g('PATCH', DR + '/' + id + '?fields=id', { trashed: true }); } catch (e) { if (e.status !== 404) throw e; }
      io.keep.set(KEY, null); io.keep.set(TURN, null);
    },
  };
}
if (typeof module !== 'undefined') module.exports = Sheet; else root.RPGmailSheet = Sheet;
})(typeof window !== 'undefined' ? window : this);

/* RuPeace bank emails: what runs when a push woke RuPeace on the phone (WakeJob.java, app 2.7.6). Nobody sees this page: it is opened out
   of sight for a moment, reads the private Sheet and hands each new payment over, and the phone shows it like a bank text's. Part of
   gmail/ (README.md); built with read.js and sheet.js in front (build.py).
   It only reads what RuPeace keeps on this phone (rp.gmail.…), and writes nothing there: RuPeace may be open at the same moment. What it
   needs to know about banks and accounts RuPeace left in rp.gmail.known the last time it was open (queue.js). Opened by anybody else, in
   a browser, it does nothing at all.
   Only payments that came within a day, the newest six: what is older waits in RuPeace. One that RuPeace itself read minutes ago, before
   the push, is handed over all the same: the phone knows whether it showed it. An email that can't be read waits in RuPeace too; the phone
   then says only that one came (door.miss, app 2.7.8: WakeNote.java), as it does when nothing could be looked at. */
(function (root) {
'use strict';
const DAY = 864e5, MOST = 6, JUST = 10 * 6e4;
/** what is new: {items, words, miss}; miss: the newest one that can't be read, or '' (RuPeace must be opened). keep: get(k) of rp.gmail.…; g: one request to Google; now: ms */
async function look(keep, g, now) {
  const get = k => { try { return JSON.parse(keep.get(k) || 'null'); } catch (e) { return null; } };
  const id = keep.get('sheet'), known = get('known');
  if (!id || Number(keep.get('off'))) return { items: [], words: 'emails are off' };
  if (!known || known.sheet !== id || !Array.isArray(known.banks) || !Array.isArray(known.accounts)) return { items: [], words: 'RuPeace has to be opened once first', miss: '' };
  const q = get('q'), had = new Set(q && q.sheet === id && Array.isArray(q.l) ? q.l.filter(e => e && !(e.state === 'new' && !e.own && e.at > now - JUST)).map(e => e.key) : []);
  const { rows, done } = await root.RPGmailSheet({ g, keep: { get: keep.get, set() { } } }).box();
  const items = [], from = known.from || {}; let miss;
  rows.filter(r => r.at > now - DAY && !done[r.id] && !had.has('gm:' + r.id)).sort((a, b) => b.at - a.at).forEach(({ id: m, at, mail }) => {
    if (items.length >= MOST || at < (Number(from[root.RPGmail.address(mail.from)]) || 0)) return;
    let p; try { p = root.RPGmail.read(mail, { banks: known.banks }); } catch (e) { return; }
    if (p.kind === 'pay') items.push(give(m, at, p, known)); else if (p.kind === 'unsure' && miss == null) miss = m;
  });
  return { items: items.reverse(), words: items.length ? items.length + ' new' : 'nothing new', miss };
}
/** one payment for the phone's own list. p goes along, so that RuPeace has it at once when it opens; low: the words its category is
 *  guessed from, with those the phone's reader looks for in a bank text */
function give(id, at, p, known) {
  const bank = known.banks.find(b => b.id === p.bank) || {}, it = root.RPGmail.item(p, at, bank.name), a = root.RPGmail.account(known.accounts, p.last, p.bank, p.card === 'credit');
  const low = [it.body, it.vpa, p.bill && 'card payment', p.cash && 'cash deposit', p.to && p.to.length >= 4 && 'to a/c xx' + p.to].filter(Boolean).join(' ').toLowerCase();
  const out = Object.assign(it, { key: 'gm:' + id, what: 'email', at, low, acc: a ? a.id : 0, refund: p.back ? 1 : 0, p: Object.assign({}, p, { name: bank.name }) });
  delete out.p.kind;
  ['last4', 'ref', 'vpa', 'bal'].forEach(k => { if (out[k] === '' || out[k] == null) delete out[k]; });
  return out;
}
async function run(door) {
  const keep = { get: k => { try { return localStorage.getItem('rp.gmail.' + k); } catch (e) { return null; } } }, pass = door.pass();
  if (!pass) return door.end('no Google pass', false);
  const g = async (method, url, body) => {
    const r = await fetch(url, { method, cache: 'no-store', credentials: 'omit', headers: { Authorization: 'Bearer ' + pass }, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw Object.assign(new Error('Google said ' + r.status), { status: r.status });
    return r.json();
  };
  const miss = id => { if (door.miss) door.miss(id); };                // an older app has no such word
  try { const x = await look(keep, g, Date.now()); if (x.items.length) door.show(JSON.stringify(x.items)); if (x.miss != null) miss(x.miss); door.end(x.words, false); }
  catch (e) { miss(''); door.end(e.status ? 'Google said ' + e.status : 'no internet', !e.status || e.status === 429 || e.status >= 500); }
}
root.RPGmailWake = { look, give, run };
if (root.RuPeaceWake) run(root.RuPeaceWake);
})(typeof window !== 'undefined' ? window : globalThis);
