/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: a credit card's statement, for its close-off (feature 'cardstmt'; owner 2026-12-21, previews/build/cardclose).
   One rule for the card close-off on Home (core/phone-close.js) and its reminder (core/phone-notify.js, android Remind):
   - a statement is ready to check once the bank's statement text has come (read on this phone by Bank messages, android
     SmsParser, kept as state 'stmt'), else from the day after the statement day; never from the start of the day itself.
   - the text's total due fills the close-off: ✓ closes it when RuPeace says the same, else the difference screen opens
     with the total already in. Only the card owner's phone has the text; others see the card from the next day.
   'cardstmt' off: no text is used (next-day timing only). */
(function () {
  const on = () => !App.features || App.features.on('cardstmt');
  const dayIn = (y, m, d) => y + '-' + String(m).padStart(2, '0') + '-' + String(Math.min(d, new Date(y, m, 0).getDate())).padStart(2, '0');
  const shift = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return App.ymd(d); };
  const ym = iso => iso.split('-').map(Number);
  const month = (y, m, k) => { m += k; while (m < 1) { m += 12; y -= 1; } while (m > 12) { m -= 12; y += 1; } return [y, m]; };
  /** the latest statement date on or before a day */
  const onOrBefore = (sd, iso) => {
    const d = Number(sd) || 0; if (d < 1) return null;
    const [y, m] = ym(iso), st = dayIn(y, m, d);
    if (st <= iso) return st;
    const [py, pm] = month(y, m, -1);
    return dayIn(py, pm, d);
  };
  /** the statement date nearest to a day: the one a text on that day is for (android Remind.nearStmt) */
  const near = (sd, iso) => {
    const d = Number(sd) || 0; if (d < 1) return null;
    const [y, m] = ym(iso), t = new Date(iso + 'T12:00:00');
    let best = null, bd = 0;
    [-1, 0, 1].forEach(k => { const [yy, mm] = month(y, m, k), c = dayIn(yy, mm, d), dd = Math.abs(new Date(c + 'T12:00:00') - t); if (best == null || dd < bd) { best = c; bd = dd; } });
    return best;
  };
  /** the bill's due date after a statement: the first `dd` after it (android Remind.dueAfter) */
  const dueAfter = (st, dd) => {
    const d = Number(dd) || 0; if (d < 1 || !st) return '';
    const [y, m] = ym(st);
    for (let k = 0; k <= 1; k++) { const [yy, mm] = month(y, m, k), c = dayIn(yy, mm, d); if (c > st) return c; }
    return '';
  };
  /** the bank's statement text for a card, on this phone: {total, min, due, date, st, bank} (the newest), or null */
  const text = a => (on() && App.sms && App.sms.statement ? App.sms.statement(a, near) : null);
  /** the statement to check now: the last one whose next day has come, or a newer one whose text is in. {st, text} */
  const ready = (a, today) => {
    const sd = Number(a.statement_day) || 0; if (sd < 1) return null;
    today = today || App.today();
    let st = onOrBefore(sd, shift(today, -1));
    const tx = text(a);
    if (tx && tx.st > st && tx.date <= today) st = tx.st;
    return { st, text: tx && tx.st === st ? tx : null };
  };
  /** the bank's short name for "ICICI's text" */
  const bank = a => String((a && (a.provider || a.name)) || '').trim().split(/\s+/)[0] || 'the bank';
  App.cardStmt = { on, onOrBefore, near, dueAfter, ready, text, bank, shift };
})();
