/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Charts for the app's screens.
   App.PAL: category colours (Home pie) ·
   App.chart(el, { series: [{ label, color, points: [{ x: 'YYYY-MM', y }] }], refs: [{ y, label }], marks: [{ x, label }], height })
   compact: true → ₹ labels sit on their grid lines (no strip on the left), so the drawing uses the full width
   split: { x: 'YYYY-MM', before, after, pastColor } → months before x are what really happened: a light band, a line in
   pastColor (no fill), a dashed divider labelled before | after; the tooltip names them `before`
   clean lines (the loan charts): a series can have fill: false and dash: 'dash' | 'dot'; straight: true draws straight
   segments; dots: [{ x, y, color, label }] are rings on the chart, named in the tooltip for their month; a series' tip is
   its name in the tooltip (default its label); tipNote(month index) adds a last line to the tooltip */
(function () {
'use strict';
const App = window.App;
const MN = App.MN;
const PAL = ['#7466d4', '#c77aa8', '#3fb58a', '#e0a24f', '#4e9fd1', '#9a7fd8', '#dd7272', '#3aaea3'];
App.PAL = PAL;

App.chart = (host, cfg) => {
  const ymi = App.mIx;
  const W = Math.max(320, host.clientWidth || 600), H = cfg.height || 260, m = cfg.compact ? { l: 12, r: 14, t: cfg.split ? 42 : 22, b: 26 } : { l: 56, r: 16, t: 22, b: 28 };
  const pts = cfg.series.flatMap(s => s.points.map(p => ({ i: ymi(p.x), v: p.y })));
  if (!pts.length) { host.innerHTML = '<div class="empty">No data</div>'; return; }
  const x0 = Math.min(...pts.map(p => p.i)), x1 = Math.max(...pts.map(p => p.i)), span = x1 - x0;
  let y0 = Math.min(0, ...pts.map(p => p.v)), y1 = Math.max(...pts.map(p => p.v), ...(cfg.refs || []).map(r => r.y));
  /* fit: the scale starts near the lowest point, not at 0 (a loan's one year), when the points spread enough to show it */
  if (cfg.fit) { const lo = Math.min(...pts.map(p => p.v)); if (y1 - lo >= Math.max(1, y1) * 0.05) y0 = lo; }
  const raw = (y1 - y0) / 4 || 1, p10 = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / p10;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p10;
  y0 = Math.floor(y0 / step) * step; y1 = Math.ceil(y1 / step) * step || step;
  const X = i => m.l + (i - x0) / Math.max(1, span) * (W - m.l - m.r);
  const Y = v => m.t + (1 - (v - y0) / (y1 - y0)) * (H - m.t - m.b);
  const smooth = P => {
    if (cfg.straight || P.length < 3) return P.map((p, j) => (j ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
    let d = 'M' + P[0][0].toFixed(1) + ' ' + P[0][1].toFixed(1);
    for (let j = 1; j < P.length; j++) {
      const [ax, ay] = P[j - 1], [bx, by] = P[j], cx = (ax + bx) / 2;
      d += 'C' + cx.toFixed(1) + ' ' + ay.toFixed(1) + ' ' + cx.toFixed(1) + ' ' + by.toFixed(1) + ' ' + bx.toFixed(1) + ' ' + by.toFixed(1);
    }
    return d;
  };
  const uid = 'g' + Math.random().toString(36).slice(2, 7);
  const colr = (se, k) => se.color || PAL[k];
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '"><defs>' + cfg.series.map((se, k) =>
    '<linearGradient id="' + uid + k + '" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="' + colr(se, k) + '" stop-opacity=".32"/><stop offset="1" stop-color="' + colr(se, k) + '" stop-opacity="0"/></linearGradient>').join('') + '</defs>';
  /* tick labels: whole lakhs, or one or two decimals when whole ones would repeat (1.5L showed as a second '2L') */
  const ticks = []; for (let v = y0; v <= y1 + step / 2; v += step) ticks.push(v);
  const tickTxt = d => ticks.map(v => (Math.abs(v) < step / 2 ? '0' : App.lakh(v, d).replace('₹', '').replace(/\.0+L$/, 'L').replace(/(\.\d*?)0+ Cr$/, '$1 Cr').replace(/\. Cr$/, ' Cr')));
  let tickLab = tickTxt(0);
  for (let d = 1; d <= 2 && new Set(tickLab).size < tickLab.length; d++) tickLab = tickTxt(d);
  /* side: a small chart whose numbers stand left of the plot, so no line runs through them (a loan's Balance) */
  if (cfg.side) m.l = Math.max(...tickLab.map(t => t.length)) * 6.6 + 14;
  for (let ti = 0; ti < ticks.length; ti++) {
    const v = ticks[ti];
    s += '<line class="grid" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text class="tick" x="' + (cfg.side ? 0 : cfg.compact ? m.l : m.l - 8) + '" y="' + (cfg.compact && !cfg.side ? Y(v) - 4 : Y(v) + 4) +
      '" text-anchor="' + (cfg.compact ? 'start' : 'end') + '">' + tickLab[ti] + '</text>';
  }
  const pxMonth = (W - m.l - m.r) / Math.max(1, span), every = span >= 30 ? 12 : Math.max(1, Math.ceil(38 / pxMonth));
  /* long spans: every 1, 2, 5 or 10 years, as many as fit (a 25-year home loan ran its years together, 2026-12-20) */
  const yrs = [1, 2, 5, 10, 20].find(k => k * 12 * pxMonth >= 40) || 20;
  for (let i = x0; i <= x1; i++) {
    if (span >= 30 ? i % 12 === 0 && Math.floor(i / 12) % yrs === 0 : (i - x0) % every === 0) {
      const lab = span < 30 ? MN[i % 12] + (i % 12 === 0 || i === x0 ? ' ' + String(Math.floor(i / 12)).slice(2) : '') : String(Math.floor(i / 12));
      s += '<text class="tick" x="' + X(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + lab + '</text>';
    }
  }
  (cfg.refs || []).forEach(r => { s += '<line class="ref" x1="' + m.l + '" x2="' + (W - m.r) + '" y1="' + Y(r.y) + '" y2="' + Y(r.y) + '"/><text class="lbl" x="' + (W - m.r) + '" y="' + (Y(r.y) - 5) + '" text-anchor="end">' + App.esc(r.label) + '</text>'; });
  const iS = cfg.split ? ymi(cfg.split.x) : null, past = i => iS !== null && i < iS;
  if (iS !== null && iS > x0) {
    const xn = (X(iS - 1) + X(iS)) / 2;
    s += '<rect class="past" x="' + m.l + '" y="' + m.t + '" width="' + (xn - m.l).toFixed(1) + '" height="' + (H - m.t - m.b) + '" rx="6"/>' +
      '<line class="split" x1="' + xn + '" x2="' + xn + '" y1="' + (m.t - 22) + '" y2="' + (H - m.b) + '"/>' +
      (xn - m.l >= 52                                               // a narrow band (one past month): both labels start from the left
        ? '<text class="lbl was" x="' + (xn - 5) + '" y="' + (m.t - 26) + '" text-anchor="end">' + App.esc(cfg.split.before) + '</text>' +
          '<text class="lbl" x="' + (xn + 5) + '" y="' + (m.t - 26) + '">' + App.esc(cfg.split.after) + '</text>'
        : '<text class="lbl was" x="' + m.l + '" y="' + (m.t - 26) + '">' + App.esc(cfg.split.before) + '</text>' +
          '<text class="lbl" x="' + (m.l + 52) + '" y="' + (m.t - 26) + '">' + App.esc(cfg.split.after) + '</text>');
  }
  const markAt = {};
  (cfg.marks || []).forEach(k => { const i = ymi(k.x); if (i < x0 || i > x1) return; (markAt[i] = markAt[i] || []).push(k.label); });
  Object.keys(markAt).forEach(i => { s += '<circle class="mk" cx="' + X(Number(i)) + '" cy="' + (H - m.b) + '" r="3.5"/>'; });
  cfg.series.forEach((se, k) => {
    let P = se.points.map(p => [X(ymi(p.x)), Y(p.y)]);
    if (!P.length) return;
    const nPast = se.points.filter(p => past(ymi(p.x))).length;
    if (nPast) {                                                   // what really happened: its own colour, no fill, a dot each month
      const PP = P.slice(0, nPast), pc = cfg.split.pastColor || colr(se, k);
      if (PP.length > 1) s += '<path class="line was" d="' + smooth(PP) + '" fill="none" stroke="' + pc + '"/>';
      PP.forEach(q => { s += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="3.5" fill="' + pc + '" stroke="var(--surface)" stroke-width="2"/>'; });
      P = P.slice(nPast - 1);                                       // the estimate carries on from the last real month
      if (P.length < 2) return;
    }
    const d = smooth(P), base = Y(Math.max(0, y0));
    if (se.fill !== false) s += '<path d="' + d + 'L' + P[P.length - 1][0].toFixed(1) + ' ' + base + 'L' + P[0][0].toFixed(1) + ' ' + base + 'Z" fill="url(#' + uid + k + ')"/>';
    const dash = se.dash === 'dash' ? ' stroke-dasharray="5 4"' : se.dash === 'dot' ? ' stroke-dasharray="0.5 5" stroke-linecap="round"' : '';
    s += '<path class="line" d="' + d + '" fill="none" stroke="' + colr(se, k) + '"' + dash + '/>';
    const L = P[P.length - 1];
    s += '<circle cx="' + L[0] + '" cy="' + L[1] + '" r="4.5" fill="' + colr(se, k) + '" stroke="var(--surface)" stroke-width="2"/>';
  });
  const dotAt = {};
  // two things in one month (prepaid, and this month's EMI not paid yet): rings inside each other, the later one outside
  (cfg.dots || []).forEach(o => { const i = ymi(o.x); if (i < x0 || i > x1) return; const k = (dotAt[i] = dotAt[i] || []).push(o) - 1;
    s += '<circle class="ev" cx="' + X(i).toFixed(1) + '" cy="' + Y(o.y).toFixed(1) + '" r="' + (5 + k * 4) + '" fill="' + (k ? 'none' : 'var(--surface)') + '" stroke="' + o.color + '" stroke-width="2.5"/>'; });
  s += '<g class="hov" style="display:none"><line class="cross" y1="' + m.t + '" y2="' + (H - m.b) + '"/>' + cfg.series.map((se, k) => '<circle r="5" fill="' + colr(se, k) + '" stroke="var(--surface)" stroke-width="2"/>').join('') + '</g>';
  s += '<rect class="hit" x="' + m.l + '" y="' + m.t + '" width="' + (W - m.l - m.r) + '" height="' + (H - m.t - m.b) + '" fill="transparent"/></svg><div class="tip"></div>';
  host.innerHTML = s;
  const svg = host.querySelector('svg'), hov = host.querySelector('.hov'), tip = host.querySelector('.tip');
  const dots = hov.querySelectorAll('circle'), cross = hov.querySelector('line');
  const move = ev => {
    const rc = svg.getBoundingClientRect();
    let i = Math.round(x0 + ((ev.clientX - rc.left) * W / rc.width - m.l) / (W - m.l - m.r) * span);
    i = Math.max(x0, Math.min(x1, i));
    hov.style.display = ''; cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i));
    let h = '<div class="tt">' + MN[i % 12] + ' ' + Math.floor(i / 12) + '</div>';
    if (markAt[i]) h += markAt[i].map(t => '<div class="tm">• ' + App.esc(t) + '</div>').join('');
    if (dotAt[i]) h += dotAt[i].map(o => '<div class="tm te"><i style="border-color:' + o.color + '"></i>' + App.esc(o.label) + '</div>').join('');
    const named = new Set();   // two series with the same tip name (a line and where it carries on) show once
    cfg.series.forEach((se, k) => {
      const p = se.points.find(q => ymi(q.x) === i), nm = se.tip || se.label;
      const was = past(i), c = was ? (cfg.split.pastColor || colr(se, k)) : colr(se, k);
      if (p && !(se.tip && named.has(nm))) { named.add(nm); dots[k].setAttribute('cx', X(i)); dots[k].setAttribute('cy', Y(p.y)); dots[k].setAttribute('fill', c); dots[k].style.display = ''; h += '<div class="tr"><span><i style="background:' + c + '"></i>' + App.esc((was ? cfg.split.before : nm) || '') + '</span><b>' + App.money(p.y) + '</b></div>'; }
      else dots[k].style.display = 'none';
    });
    if (cfg.tipNote) { const t = cfg.tipNote(i); if (t) h += '<div class="tm tn">' + App.esc(t) + '</div>'; }
    tip.innerHTML = h; tip.style.display = 'block';
    const tx = X(i) * rc.width / W, tw = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(rc.width - tw, tx + (tx > rc.width / 2 ? -tw - 14 : 14))) + 'px';
    tip.style.top = '8px';
  };
  const hit = host.querySelector('.hit');
  svg.style.touchAction = 'pan-y';
  let down = false;
  hit.addEventListener('pointerdown', ev => { down = true; try { hit.setPointerCapture(ev.pointerId); } catch (e) { /* fine */ } move(ev); });
  hit.addEventListener('pointermove', ev => { if (down || ev.pointerType === 'mouse') move(ev); });
  const up = () => { down = false; };
  hit.addEventListener('pointerup', up); hit.addEventListener('pointercancel', up);
  const hide = () => { hov.style.display = 'none'; tip.style.display = 'none'; };
  hit.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse') hide(); });
  /* a tap anywhere outside the chart closes the details (on a phone there is no "mouse leaving") */
  const away = ev => { if (!host.isConnected) return document.removeEventListener('pointerdown', away, true); if (!host.contains(ev.target)) hide(); };
  document.addEventListener('pointerdown', away, true);
};
})();
