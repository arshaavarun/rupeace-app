/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* core/sms-mask.js — a bank text made safe to send to us ("Send to learn"): only its pattern is left. Every digit becomes 9, and every word is hidden except the common
   banking words below (owner, 31 Dec 2026), so no name, shop, place, UPI ID or link goes out, in any script. A word nobody thought of is hidden, never let through.
     App.maskText('Rs.500 paid to Ramesh Kumar UPI Ref 612345678901')  ->  'Rs.999 paid to ••• UPI Ref 999999999999'
   Before adding a word: could it be somebody's name, a shop or a place? Then it stays out. Tests: google/test/sms_mask.js */
(() => {
  'use strict';
  const App = window.App = window.App || {}, HID = '•••';
  const KNOWN = new Set((
    'rs inr rupee rupees amount amt total value lakh lac crore usd eur gbp aed sgd ' +
    'debited debit dr credited credit cr spent paid sent received withdrawn withdrawal purchase purchased deducted charged transferred transfer deposited deposit dep ' +
    'refund refunded reversed reversal added loaded recharge recharged topup payment payments pay txn txns transaction transactions trxn processed initiated successful successfully ' +
    'success failed failure declined unsuccessful pending completed done used swiped booked settled adjusted ' +
    'ac acc acct account accounts card cards cc no number num ending ended bank banking wallet balance bal avl avbl avail available limit lmt outstanding os ledger clear savings current ' +
    'upi vpa imps neft rtgs ach nach ecs si mandate autopay auto emandate ppi fastag toll plaza atm pos ecom online netbanking internet mobile cheque chq clearing clg cash cdm ' +
    'ref reference refno rrn utr umn id info date dt time hrs ist am pm today ' +
    'emi loan due dues min minimum bill statement stmt generated interest charge charges fee fees penalty tax gst tds overdue instalment installment sip ppf nps fd rd ' +
    'to from by on at for of via with using thru through towards against in into and or if not is are was were has have had been be your you yr ur the this that an it do as per ' +
    'dear customer cust sir madam user thank thanks call sms block report dispute help helpline contact visit click link login please pls kindly immediately never share otp pin cvv alert ' +
    'linked registered regd created activated revoked cancelled expired blocked monthly weekly daily yearly quarterly starting valid till until ' +
    'beneficiary remitter contribution passbook branch email dated payable cashback updated machine').split(' '));
  /* known, but also how a shop may be called (INFO EDGE, ABC MOBILE): beside a hidden word they go with it */
  const NAMEY = 'info|mobile|current|total|internet|online|pos|clear|savings|value|purchase|cash|date|today|interest|pay|user|help|credit(?! card)|branch|machine';
  const AFTER = new RegExp('•••[ &\'’-]{1,3}(?:' + NAMEY + ')(?![\\p{L}\\p{N}])', 'giu'), BEFORE = new RegExp('(^|[^\\p{L}\\p{N}•])(?:' + NAMEY + ')[ &\'’-]{1,3}(?=•••)', 'giu');
  const together = s => s.replace(/•••(?:[ \t.,&'’_-]*•••)+(?!@)/g, HID);                                       // how many words a name has is nobody's business either
  const MONTH = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december)$/;
  /* in this order: a link · a UPI ID or email · A/c · P2A and P2M · a word in any script · a digit in any script */
  const PART = /(?:https?:\/\/|www\.)\S+|[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}\/\S*|[^\s()[\]<>:;,\/]*@[^\s()[\]<>:;,\/]*|a\/c(?![a-wyz])|p2[am](?![\p{L}\p{N}])|\p{L}[\p{L}\p{M}'’]*|\p{N}/giu;
  const word = (w, at, all) => {
    const low = w.toLowerCase(), before = all.slice(0, at), after = all.slice(at + w.length);
    if (KNOWN.has(low)) return w;
    if (/^x+$/.test(low) && /^[\s*.-]{0,3}\p{N}/u.test(after)) return w;                                       // XX1234: the bank's own hiding
    if (MONTH.test(low) && (/\p{N}(?:st|nd|rd|th)?[-\/ .,]{0,2}$/iu.test(before) && /^[-\/ .,'’]{0,2}\p{N}/u.test(after) || /^[-'’]\p{N}{2}(?!\p{N})/u.test(after))) return w;   // 31-Dec-26, Nov-26; "May" alone may be a person
    return HID;
  };
  const parts = text => String(text == null ? '' : text).normalize('NFC').replace(PART, (p, at, all) => {
    if (/^\p{N}$/u.test(p)) return '9';
    if (p.includes('@')) return HID + '@' + HID;
    if (/^a\/c$/i.test(p)) return /\p{L}$/u.test(all.slice(0, at)) ? HID : p;
    if (/^p2[am]$/i.test(p)) return p[0] + '9' + p[2];
    return /[\p{N}\/.:]/u.test(p) ? HID : word(p, at, all);
  });
  App.maskText = text => {
    let s = together(parts(text));
    for (let i = 0, was = ''; i < 9 && was !== s; i++) { was = s; s = together(s.replace(AFTER, HID).replace(BEFORE, '$1')); }
    return s;
  };
  App.maskText.known = w => KNOWN.has(String(w).toLowerCase());
})();
