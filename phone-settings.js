/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Phone Settings (under 760px wide): a hub of live tiles, then one app-style screen per list.
   Registered with App.phonePage('settings'); the desktop Settings page (pages/settings*.js) is untouched and still used ≥ 760px.
   Screens are #/settings?s=<screen>[&id=<id>]: family, accounts, categories, loans, loan, savings, place, recurring, oneoffs,
   pins (Google version only), backup, look, tab (any other Settings tab, drawn with its desktop render).
   Edits go through the same /api/setup/<table> routes as the desktop tabs, in a slide-up sheet (App.bsheet). */
(function () {
'use strict';
const App = window.App;
const esc = App.esc;

/* ---------- look (prefixed .pss; tokens only) ---------- */
const CSS = `
:root{--pss-bank:linear-gradient(135deg,#0b7a71 0%,#0d9488 60%,#0e7490 100%);--pss-card:linear-gradient(135deg,#2e2463 0%,#7a3f8f 55%,#c25a86 100%);
--pss-cash:linear-gradient(135deg,#17805f 0%,#2fa57c 60%,#5bbf8f 100%);--pss-wallet:linear-gradient(135deg,#b4642a 0%,#d98a3c 60%,#e8b04f 100%);--pss-off:linear-gradient(135deg,#6f7396,#8f93b3)}
:root[data-theme="dark"]{--pss-bank:linear-gradient(135deg,#463ba8 0%,#6a46ad 60%,#8a4f9e 100%);--pss-card:linear-gradient(135deg,#221a4d 0%,#5f3173 55%,#9c4870 100%);
--pss-cash:linear-gradient(135deg,#11604a 0%,#1f8364 60%,#3a9c75 100%);--pss-wallet:linear-gradient(135deg,#8c4c1f 0%,#ad6c2c 60%,#bf8a3a 100%);--pss-off:linear-gradient(135deg,#3a3d5c,#55597c)}
.pss .pss-tl{display:flex;align-items:center;gap:2px;min-width:0;flex:1}
.pss .pss-tl .ph-title{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.pss .pss-tl .ph-ib{margin-left:-10px}
.pss-plus{width:44px;height:44px;border-radius:50%;border:0;display:grid;place-items:center;background:var(--fab);color:#fff;box-shadow:var(--fab-glow);cursor:pointer;flex:none}
.pss-plus svg,.pss-pill svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.pss-pill{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--chip-line);background:var(--chip-bg);color:var(--accent-fg);font:700 13.5px/1 var(--font);cursor:pointer;flex:none;display:inline-flex;align-items:center;gap:6px}
.pss-lead{color:var(--muted);font-size:13px;margin:-8px 2px 0}
.pss-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.pss-tile{display:flex;flex-direction:column;align-items:flex-start;gap:9px;min-height:112px;padding:14px;border-radius:20px;background:var(--glass);border:1px solid var(--glass-border);box-shadow:var(--shadow);backdrop-filter:var(--blur);-webkit-backdrop-filter:var(--blur);color:var(--ink);text-align:left;cursor:pointer;font:inherit;min-width:0;width:100%}
.pss-tile:hover{border-color:color-mix(in srgb,var(--accent) 40%,var(--glass-border))}
.pss-tile .ic{width:40px;height:40px;border-radius:13px;display:grid;place-items:center;font-size:19px;flex:none;background:color-mix(in srgb,var(--h) 16%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--h) 24%,transparent)}
.pss-tile .tx{display:flex;flex-direction:column;gap:2px;min-width:0;width:100%}
.pss-tile b{font-size:14.5px;font-weight:700;line-height:1.25}
.pss-tile .s{font-size:12.5px;color:var(--muted);line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.pss-tile .s em{font-style:normal;color:var(--ink-2);font-weight:650}
.pss-tile.wide,.pss-tiles>.pss-tile:last-child:nth-child(odd){grid-column:1/-1;flex-direction:row;align-items:center;min-height:76px}
.pss-sec-cap{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.07em;margin:4px 2px -4px}
.pss .ph-row .am small{font-size:11.5px;color:var(--muted);font-weight:600;white-space:nowrap}
.pss .ph-row .am small.neg{color:var(--bad)} .pss .ph-row .am small.pos{color:var(--good)}
.pss .ph-row .av{width:42px;height:42px;border-radius:50%;display:grid;place-items:center;flex:none;font:700 16px/1 var(--font);color:#fff;background:var(--h)}
.pss .ph-row.off .nm b{color:var(--muted)}
.pss .ph-card.ph-list{padding-top:4px;padding-bottom:4px}
.pss-hid{margin-top:-4px}
.pss-hid>summary,.pss-yr>summary{list-style:none;min-height:44px;display:flex;align-items:center;justify-content:space-between;gap:8px;color:var(--muted);font-weight:650;font-size:13px;cursor:pointer;padding:0 2px}
.pss-hid>summary::-webkit-details-marker,.pss-yr>summary::-webkit-details-marker{display:none}
.pss-hid>summary::after,.pss-yr>summary .chev{content:"›";font-size:20px;line-height:1;transition:transform .15s;display:inline-block}
.pss-hid[open]>summary::after,.pss-yr[open]>summary .chev{transform:rotate(90deg)}
.pss-hid .ph-list{opacity:.8}
.pss-stg{margin-top:0}.pss-stg>summary{background:var(--glass);border:1px solid var(--glass-border);border-radius:16px;padding:0 14px;min-height:52px;color:var(--ink)}.pss-stg .ph-list{opacity:1}.pss-stg[open]>summary{margin-bottom:8px}
.pss-yr{border-bottom:1px solid var(--border)}
.pss-yr:last-child{border-bottom:0}
.pss-yr>summary{color:var(--ink);font-size:14.5px;font-weight:750;min-height:52px}
.pss-yr>summary span{display:flex;align-items:center;gap:8px;min-width:0}
.pss-yr>summary small{color:var(--muted);font-weight:600;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pss-yr .ph-row{cursor:default;min-height:56px}
.pss-yr .ph-row.cur{background:color-mix(in srgb,var(--accent) 8%,transparent);border-radius:12px;padding-left:6px;padding-right:6px;margin:0 -6px;width:calc(100% + 12px)}
.pss-mo{font-size:11.5px !important;font-weight:800;color:var(--accent-fg);line-height:1.1;text-align:center}
.pss-cards{display:flex;flex-direction:column;gap:12px}
.pss-bc{position:relative;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;gap:12px;width:100%;min-height:178px;padding:16px 18px;border:0;border-radius:22px;color:#fff;text-align:left;font:inherit;cursor:pointer;background:var(--g);box-shadow:var(--hero-shadow)}
.pss-bc::before{content:"";position:absolute;width:220px;height:220px;right:-70px;top:-110px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.2),transparent 70%);pointer-events:none}
.pss-bc::after{content:"";position:absolute;width:180px;height:180px;left:-60px;bottom:-120px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.1),transparent 70%);pointer-events:none}
.pss-bc>*{position:relative;z-index:1}
.pss-bc .top{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12.5px;font-weight:600;color:rgba(255,255,255,.88)}
.pss-bc .top span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.pss-bc .chipi{position:relative;width:34px;height:25px;border-radius:6px;flex:none;background:linear-gradient(135deg,#f6dd8a,#c9a13e 55%,#e9c866);box-shadow:inset 0 0 0 1px rgba(120,85,10,.35)}
.pss-bc .chipi::before{content:"";position:absolute;inset:8px 0;border-top:1px solid rgba(120,85,10,.4);border-bottom:1px solid rgba(120,85,10,.4)}
.pss-bc .kico{flex:none;width:22px;height:22px;color:rgba(255,255,255,.78)}.pss-bc .kico .ico{width:22px;height:22px;stroke:currentColor;fill:none}.pss-bc.lt .kico{color:rgba(0,0,0,.55)}
.pss-bc .mid .k{font-size:12px;color:rgba(255,255,255,.78);font-weight:600}
.pss-bc .mid .v{font-size:28px;font-weight:750;letter-spacing:-.02em;line-height:1.1;white-space:nowrap;font-variant-numeric:tabular-nums}
.pss-bc .lim{height:6px;border-radius:6px;background:rgba(255,255,255,.22);overflow:hidden;margin-top:8px}
.pss-bc .lim i{display:block;height:100%;background:#fff;border-radius:6px}
.pss-bc .limt{font-size:11.5px;color:rgba(255,255,255,.8);margin-top:4px}
.pss-bc .bot{display:flex;justify-content:space-between;align-items:flex-end;gap:10px}
.pss-bc .bot>div{min-width:0}
.pss-bc .nm{font-weight:750;font-size:15.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pss-bc .ow{font-size:12px;color:rgba(255,255,255,.8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pss-bc .l4{font-size:14px;font-weight:700;letter-spacing:.14em;white-space:nowrap;font-variant-numeric:tabular-nums}
.pss-bc.off{opacity:.8}
.pss-bc .bk{font-weight:800;letter-spacing:.08em}.pss-bc .nw{font-style:italic;font-weight:900;font-size:14px;flex:none}
.pss-bc.edge,.lk-card.edge{box-shadow:inset 0 0 0 2px var(--edge),var(--hero-shadow)}
.pss-bc.lt{color:#1c1f23}.pss-bc.lt .top,.pss-bc.lt .mid .k,.pss-bc.lt .limt,.pss-bc.lt .ow{color:rgba(0,0,0,.66)}.pss-bc.lt .lim{background:rgba(0,0,0,.15)}.pss-bc.lt .lim i{background:#1c1f23}
.pss-ring{width:42px;height:42px;flex:none;position:relative;display:grid;place-items:center}
.pss-ring>svg{position:absolute;inset:0;width:42px;height:42px;transform:rotate(-90deg)}
.pss-ring>svg circle{fill:none;stroke-width:4}
.pss-ring .bg{stroke:var(--grid-soft)} .pss-ring .fg{stroke:var(--accent);stroke-linecap:round}
.pss-ring.over .fg{stroke:var(--bad)} .pss-ring.good .fg{stroke:var(--good)}
.pss-ring .e{font-size:17px;line-height:1}
.pss .ph-row .amt.over{color:var(--bad)}
.pss-cbar{height:4px;border-radius:4px;background:var(--grid-soft);overflow:hidden;margin-top:5px}
.pss-cbar i{display:block;height:100%;border-radius:4px;background:var(--accent)}
.pss-cbar.over i{background:var(--bad)} .pss-cbar.good i{background:var(--good)}
.pss-catrow .nm .pss-cbar{max-width:220px}
.pss-chipbox{padding:10px 0 2px}
.pss-chipbox .cap{font-size:12px;color:var(--muted);font-weight:600;margin:0 0 8px}
.pss .ph-hero .big small{font-size:15px;font-weight:600;opacity:.8;margin-left:6px}
.pss-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 14px}
.pss-note{font-size:12.5px;color:var(--muted);margin:10px 0 0}
.pss-note b{color:var(--ink-2)}
.pss-ff{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 12px}
.pss-ff{row-gap:0}.pss-ff>.pss-f:not(.pss-row){padding:10px 0}
.pss-row{display:flex;align-items:center;gap:10px;min-height:50px;border-top:1px solid var(--border);flex-wrap:wrap;padding:2px 0}
.pss-sec+.pss-row,.pss-ff>.pss-row:first-child{border-top:0}
.pss-row .pss-rl{flex:1 1 auto;min-width:84px;font-size:14px;color:var(--muted);font-weight:500;padding:12px 0;cursor:pointer}
.pss-row>input,.pss-row>select{flex:0 1 62%;min-width:0;width:auto!important;height:44px!important;border:1px solid transparent!important;background-color:transparent!important;text-align:right;font:650 15px/1.2 var(--font)!important;color:var(--ink);padding:4px 10px!important;border-radius:12px!important;box-shadow:none}
.pss-row>input:hover{background-color:var(--surface-2)!important}
.pss-row>input:focus{background-color:var(--surface-2)!important;border-color:var(--accent)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 20%,transparent)}
.pss-row>input::placeholder{color:color-mix(in srgb,var(--muted) 80%,transparent);font-weight:500}
.pss-row>input[data-date]{padding-left:10px!important;padding-right:30px!important;background-position:right 8px center!important;cursor:pointer}
.pss-row>.hint{flex:0 0 100%;margin:-4px 0 10px!important}
.pss-row .pss-dd{flex:0 1 auto;max-width:66%;width:auto;min-height:44px;padding:4px 4px 4px 8px;border:0;border-radius:12px;background:transparent;display:flex;align-items:center;gap:8px;color:var(--ink);font:650 15px/1.2 var(--font);cursor:pointer}
.pss-row .pss-dd:active,.pss-row .pss-dd.open{background:var(--surface-2)}
.pss-row .pss-dd .v{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.pss-row .pss-dd .c{width:16px;height:16px;flex:none;fill:none;stroke:var(--muted);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;transition:transform .2s}
.pss-row .pss-dd.open .c{transform:rotate(90deg)}
.pss-row .pss-dd.warn{color:var(--warn-ink)}.pss-row .pss-dd.warn .c{stroke:var(--warn-ink)}
.pss-row .pss-dd.none{color:var(--muted);font-weight:500;font-size:13.5px}
.pss-b{width:28px;height:28px;flex:none;border-radius:50%;display:inline-grid;place-items:center;background:var(--pm-ring);overflow:hidden;color:var(--ink-2)}
.pss-b.face{background:var(--av,var(--accent));color:#fff;font:800 12.5px/1 var(--font)}
.pss-b.bank{font:800 9.5px/1 var(--font);color:#fff}.pss-b.bank.l2,.pss-b.bank.l3{font-size:10.5px}.pss-b.bank.l5,.pss-b.bank.l6{font-size:7.5px}
.pss-b.pm .pm-art{width:27px;height:27px}
.pss-b.e .ico{width:16px;height:16px}
.pss-f{grid-column:1/-1;min-width:0}
.pss-f.half{grid-column:auto}
.pss-f .qa-cap{display:block;margin-bottom:6px}
.pss-f input:not([type=checkbox]),.pss-f select{width:100%;height:46px;font-size:15px;border-radius:14px;padding:4px 12px}
.pss-f input[data-date]{padding-left:38px}
.pss-f .hint{margin-top:6px;line-height:1.4}
.pss-f .ph-wrap .hint{align-self:center}
.pss-sec{grid-column:1/-1;font-size:14px;font-weight:750;color:var(--ink);padding-top:12px;border-top:1px solid var(--border);margin-top:2px}
.pss-sec:first-child{border-top:0;padding-top:0}
.pss-sw{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:48px;padding:0 2px;border:0;background:transparent;color:var(--ink);font:600 14.5px/1.3 var(--font);cursor:pointer;text-align:left}
.pss-sw small{display:block;font-size:12.5px;color:var(--muted);font-weight:500}
.pss-sw i{flex:none;width:48px;height:28px;border-radius:999px;background:color-mix(in srgb,var(--muted) 38%,transparent);position:relative;transition:background .15s}
.pss-sw i::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .15s}
.pss-sw[aria-checked="true"] i{background:var(--accent)}
.pss-sw[aria-checked="true"] i::after{transform:translateX(20px)}
.pss-sheet .qa-foot .btn.ghost{flex:none}
.pss-tab .card{margin:0;padding:14px 16px;border-radius:20px}.pss-tab .card h2{font-size:15.5px;margin-bottom:4px}.pss-tab .card>p{font-size:12.5px;color:var(--muted)}
.pss-tab .btn{min-height:44px}
.pss-look .tseg button{min-height:44px;font-size:13.5px}
.pss-pin{display:flex;gap:10px;align-items:center}
.pss-actions{display:flex;flex-direction:column;gap:10px}
a.ph-tap{display:block;color:inherit;text-decoration:none;cursor:pointer}a.ph-tap:hover{text-decoration:none;border-color:color-mix(in srgb,var(--accent) 40%,var(--glass-border))}
.pss-actions .btn{min-height:48px;justify-content:center;font-size:14.5px;border-radius:16px}
`;
if (!document.getElementById('pss-css')) { const st = document.createElement('style'); st.id = 'pss-css'; st.textContent = CSS; document.head.appendChild(st); }

/* ---------- small helpers ---------- */
const SVG = p => '<svg viewBox="0 0 24 24" aria-hidden="true">' + p + '</svg>';
const I = { left: SVG('<path d="m15 6-6 6 6 6"/>'), right: SVG('<path d="m9 6 6 6-6 6"/>'), plus: SVG('<path d="M12 5v14M5 12h14"/>'), edit: SVG('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>') };
const TYPES = [['expense', 'Expense'], ['income', 'Income'], ['savings', 'Savings'], ['loan', 'Loan payment'], ['transfer', 'Transfer']];
const TYPE_GROUP = { expense: 'Spending', income: 'Money in', savings: 'Savings', loan: 'Loan payments', transfer: 'Transfers' };
const typeLabel = t => (TYPES.find(x => x[0] === t) || [t, App.label(t)])[1];
const ACCT_KINDS = [['bank', 'Bank account', App.ico('bank')], ['card', 'Credit card', App.ico('card')], ['cash', 'Cash', App.ico('money')], ['wallet', 'Wallet', App.ico('wallet')]];
const FREQ = [['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['yearly', 'Yearly']];
const PARTS = [['emi', 'EMI'], ['pre_emi', 'Pre-EMI'], ['prepay', 'Prepayment'], ['charges', 'Charges']];
const DISB = [['full', 'Full'], ['stages', 'In stages']];
const PREPAY = [['none', 'None'], ['surplus_quarterly', 'Every quarter'], ['fixed_monthly', 'Every month']];
const REPAY = [['emi', 'Principal + interest'], ['interest', 'Interest only, then EMI'], ['bullet', 'Interest only, principal at the end']];
const RELATIONS = ['Self', 'Spouse', 'Child', 'Parent', 'Other'];
const THEME_LABEL = { light: 'Light', dark: 'Dark', auto: 'Follow phone' };
const ST = { paid: ['Paid', 'good'], short: ['Short', 'warn'], missed: ['Missed', 'bad'], early: ['Paid extra', 'good'], due: ['Due', 'warn'], overdue: ['Overdue', 'bad'], closed: ['Closed', ''], upcoming: ['Upcoming', ''] };
const LSTATUS = { 'not started': 'Not started', 'pre-EMI': 'Pre-EMI', 'interest only': 'Interest only', EMI: 'EMI', closed: 'Closed' };
const opts = pairs => pairs.map(([value, label, emoji]) => ({ value, label, emoji }));
const thisMonth = () => App.today().slice(0, 7);
const mIdx = ym => { const [y, m] = ym.split('-').map(Number); return y * 12 + m - 1; };
const dshort = iso => { const [, m, d] = iso.split('-').map(Number); return d + ' ' + App.MN[m - 1]; };
const parseAmt = s => { const t = String(s == null ? '' : s).replace(/[,₹\s]/g, ''); if (t === '') return NaN; const n = Number(t); return isFinite(n) ? n : NaN; };
/* ₹8.6k · ₹12k · ₹1.25L (short, for "spent / plan") */
const kfmt = (v, rupee = true) => {                                     // ₹12,500 · ₹1.25L · ₹1.5 Cr (Indian, no "k")
  v = Math.round((Number(v) || 0) * 100) / 100; const a = Math.abs(v), s = (v < 0 ? '−' : '') + (rupee ? '₹' : '');
  if (a < 1e5) return s + App.num2(a);
  return s + (a >= 1e7 ? (a / 1e7).toFixed(2) + ' Cr' : (a / 1e5).toFixed(2).replace(/\.?0+$/, '') + 'L');
};
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
const pick = (kind, cur, test) => (App.opt[kind] || []).filter(x => (x.active !== 0 || String(x.id) === String(cur)) && (!test || test(x)));
const peopleOf = key => v => pick('people', v[key]).map(p => ({ value: p.id, label: p.name }));
/* By for income: only the people who earn (Family › a person › Earns), and whoever is already picked; everyone if nobody is marked */
/* whoever pays uses their own accounts (or shared ones); all of them if they have none of the kind */
const ownsAcct = (v, a) => !a.owner_id || !v.person_id || String(a.owner_id) === String(v.person_id) || String(a.id) === String(v.account_id);
const ownAccts = (v, test) => { const mine = pick('accounts', v.account_id, a => (!test || test(a)) && ownsAcct(v, a)); return mine.length ? mine : pick('accounts', v.account_id, test); };
const byOf = key => v => { const all = pick('people', v[key]);                       // who pays or receives: only people who earn (all when nobody is marked)
  const earn = all.filter(p => p.earns || String(p.id) === String(v[key])); return (earn.some(p => p.earns) ? earn : all).map(p => ({ value: p.id, label: p.name })); };
const loanKinds = () => (App.opt.choices.loan_kinds || []).filter(k => k !== 'family').map(k => ({ value: k, label: App.label(k) }));   // family: its own form (Borrowed money)
const savKinds = () => (App.savingsKinds ? App.savingsKinds() : (App.opt.choices.savings_kinds || []).map(k => ({ value: k, label: App.label(k) })));
const savKindLabel = k => (savKinds().find(o => o.value === k) || { label: App.label(k) }).label;
const SAV_ICON = { mutual_fund: App.ico('trend'), stocks: App.ico('trend'), ppf: App.ico('bank'), epf: App.ico('bank'), nps: App.ico('bank'), fd: App.ico('bank'), rd: App.ico('bank'), gold: App.ico('coin'), other: App.ico('piggy') };
const personName = id => App.nameOf('people', id);
const settled = async calls => (await Promise.allSettled(calls)).map(r => (r.status === 'fulfilled' ? r.value : null));
const monthRange = () => { const f = thisMonth() + '-01'; return { from: f, to: App.monthEnd(f) }; };

/* ---------- navigation: #/settings?s=screen&id=… with a back button that pops history when it came from the parent ---------- */
const HUB = '#/settings';
const qp = k => new URLSearchParams(location.hash.split('?')[1] || '').get(k);
/* common names offered as chips when picking a category (made when picked); everyone can rename or hide them later */
const SUGGEST = App.SUGGEST_CATS = {                // also offered in the add sheet (core/phone.js); the first part = google/server/setup.js DEFAULT_CATEGORIES_
  income: ['Salary', 'Business income', 'Freelance', 'Rent received', 'Interest', 'Dividends', 'Refunds & cashback', 'Gifts received', 'Other income',
    'Bonus', 'Pension', 'Sold something'],
  expense: ['Rent', 'Society maintenance', 'Electricity', 'Water', 'Cooking gas', 'Internet', 'Phone', 'Groceries', 'Milk & dairy', 'Eating out',
    'House help', 'Fuel', 'Cab & auto', 'Vehicle upkeep', 'Medical', 'Insurance', 'School fees', 'Kids', 'Personal care', 'Shopping', 'Clothing',
    'Entertainment', 'Subscriptions', 'Travel', 'Gifts & festivals', 'Donations', 'Miscellaneous',
    'Gym & fitness', 'Pets', 'Parking & toll', 'Books', 'Taxes', 'Bank charges', 'Hobbies', 'Laundry'],
  savings: ['SIP', 'Stocks', 'PPF', 'NPS', 'Fixed deposit', 'Recurring deposit', 'Gold', 'Chit fund', 'Emergency fund', 'EPF', 'Sukanya Samriddhi', 'Bonds'],
};
const href = (s, id) => HUB + '?' + App.qs({ s, id });
/* trail of hashes this tab moved through (going back pops), so Back pops history only when the parent is really the entry
   before; otherwise (opened from a link or a refresh) it replaces this entry with the parent */
const trail = [location.hash];
let replacing = false;
window.addEventListener('hashchange', () => {
  const h = location.hash;
  if (replacing) { trail[trail.length - 1] = h; replacing = false; }
  else if (trail.length > 1 && trail[trail.length - 2] === h) trail.pop();
  else { trail.push(h); if (trail.length > 60) trail.shift(); }
});
const replaceTo = h => { if (location.hash === h) return; replacing = true; location.replace(h); };
/* back to the parent; or, when this screen was opened from another page (e.g. a loan card on the Loans tab), back to that page */
const goBack = parent => { const prev = trail.length > 1 ? trail[trail.length - 2] : null; if (prev != null && (prev === parent || !/^#\/settings/.test(prev))) history.back(); else replaceTo(parent); };
const top = (title, back, right) => '<div class="ph-top"><div class="pss-tl">' +
  (back ? '<button type="button" class="ph-ib" data-back="' + esc(back) + '" aria-label="Back">' + I.left + '</button>' : '') +
  '<div class="ph-title">' + esc(title) + '</div></div>' + (right || '') + '</div>';
const aheadRight = btn => '<span class="ah-right">' + btn + App.avatar() + '</span>';      // an Ahead page: its + and the photo
/* a page's own add: no button at the top any more (#10); the + in the bottom bar presses this hidden one */
const plusBtn = (what, attr) => '<button type="button" hidden data-pageplus ' + (attr || 'data-new') + ' aria-label="Add ' + esc(what) + '"></button>';
const editBtn = '<button type="button" class="pss-pill" data-edit>' + I.edit + 'Edit</button>';

/* ---------- list rows ---------- */
const row = ({ attrs = '', ic = '', hue, av, avId, title, sub = '', amt = '', amtCls = '', small = '', smallCls = '', tag = '', off = false, go = true, extra = '' }) =>
  '<button type="button" class="ph-row' + (off ? ' off' : '') + '" ' + attrs + '>' +
  (av ? '<span class="av" style="--h:' + App.hue(av) + '">' + esc(String(av).trim().charAt(0).toUpperCase()) + (avId ? App.photoOf(avId) : '') + '</span>'
    : ic ? '<span class="ic" style="--h:' + (hue || App.hue(title)) + '">' + ic + '</span>' : '') +
  '<span class="nm"><b>' + esc(title) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + extra + '</span>' +
  (amt || small || tag ? '<span class="am">' + (amt ? '<span class="amt ' + amtCls + '">' + amt + '</span>' : '') + (small ? '<small class="' + smallCls + '">' + small + '</small>' : '') + tag + '</span>' : '') +
  (go ? '<span class="go">' + I.right + '</span>' : '') + '</button>';
const listCard = rows => '<div class="ph-card ph-list">' + rows.join('') + '</div>';
const hiddenBox = (rows, what) => (rows.length ? '<details class="pss-hid"><summary>Hidden · ' + plural(rows.length, what) + '</summary>' + listCard(rows) + '</details>' : '');
const cap = (t, right) => '<div class="ph-cap"><span>' + t + '</span>' + (right || '') + '</div>';
const tagOf = (text, cls) => '<span class="ph-tag ' + (cls || '') + '">' + esc(text) + '</span>';

/* ================= the edit sheet: same fields and rules as the desktop tab =================
   fields: [{ key, label, type: text|email|money|num|int|date|month|chips|check|pin, required, options(v), ref, show(v), sec, half,
             hint, placeholder, newCat, onPick(v), maxlength, text }] */
/* the small round in front of a picked value: a person's initial, an account's bank letters, a way of paying's picture, or the option's own icon */
function badgeOf(f, o) {
  const k = f.key, id = o.value;
  if (/account_id$/.test(k) && id !== '' && id != null) { const a = (App.opt.accounts || []).find(x => String(x.id) === String(id)); if (a && App.acctRound) return App.acctRound(a, 'pss-b'); }
  if (/^(owner_id|borrower_id|person_id|for_id|lender_id)$/.test(k) && id !== '' && id != null) {
    const nm = String(o.label || '?').trim(), me = App.me && App.me();
    return App.face(id, 'pss-b');
  }
  if (k === 'method' && App.payArt && id) return '<span class="pss-b pm">' + App.payArt(id) + '</span>';
  return o.emoji ? '<span class="pss-b e">' + o.emoji + '</span>' : '';
}
function editSheet({ title, fields, values = {}, isNew, save, del, delLabel = 'Delete', head = null }) {   // head(v): a live picture above the fields
  const v = Object.assign({}, values);
  fields.forEach(f => { if ((f.type === 'money' || f.type === 'num' || f.type === 'int') && v[f.key] != null && v[f.key] !== '') v[f.key] = String(v[f.key]); });
  const d = App.bsheet({
    title, cls: 'qa pss-sheet', focus: isNew && fields.some(f => f.autofocus) ? undefined : false,
    body: (head ? '<div class="pss-head" data-head></div>' : '') + '<div class="pss-ff" data-ff></div><div class="qa-err" role="alert" data-err></div>' +
      '<div class="qa-foot">' + (del ? '<button type="button" class="btn danger" data-del>' + esc(delLabel) + '</button>' : '') +
      '<button type="button" class="btn primary" data-save>' + (isNew ? 'Add' : 'Save changes') + '</button></div>',
  });
  const ff = d.querySelector('[data-ff]'), err = d.querySelector('[data-err]'), hd = d.querySelector('[data-head]');
  const drawHead = () => { if (hd) hd.innerHTML = head(v); };
  const lbl = f => (typeof f.label === 'function' ? f.label(v) : f.label);
  const shown = () => fields.filter(f => !f.show || f.show(v));
  /* chips for short fixed choices; a list for anything that grows (categories, people, accounts, loans…) */
  const isList = f => !!(f.ref || f.list || f.options(v).length > 7);
  const optsOf = f => { const list = f.options(v), val = v[f.key];
    /* keep the current value pickable even if it is not in the list (e.g. a relation typed on the laptop) */
    if (!f.ref && val != null && val !== '' && !list.some(o => String(o.value) === String(val))) list.push({ value: val, label: String(val) });
    return list; };
  const fieldHtml = f => {
    const val = v[f.key], id = 'pss_' + f.key;
    const phT = f.placeholder || (f.type === 'money' ? '₹0' : f.type === 'num' || f.type === 'int' ? '0' : f.type === 'text' || !f.type ? 'Type here' : '');   // an empty row still looks like a box to type in
    const ph = phT ? ' placeholder="' + esc(phT) + '"' : '';
    const rowLab = '<label class="pss-rl" for="' + id + '">' + esc(lbl(f)) + '</label>';   // #28: forms read as one list of rows, the label outside on the left
    let inner, row = false;
    if (f.type === 'chips' && isList(f)) {
      const list = optsOf(f), cur = list.find(o => (o.value === '' ? val == null || val === '' : val != null && String(o.value) === String(val)));
      const can = list.length || f.newCat || f.custom;
      row = true;
      inner = rowLab + '<button type="button" id="' + id + '" class="pss-dd' + (cur ? '' : can ? ' warn' : ' none') + '" data-ddk="' + f.key + '" aria-haspopup="true"' + (!can ? ' disabled' : '') + '>' +
        (cur ? badgeOf(f, cur) : '') + '<span class="v">' + esc(cur ? cur.label : can ? (f.pickText || 'Pick one') : (f.empty || 'Nothing to pick yet')) + '</span>' + (can ? '<svg class="c" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>' : '') + '</button>';
    } else if (f.type === 'chips') {
      const list = optsOf(f);
      inner = '<div class="qa-cap">' + esc(f.label) + '</div><div class="ph-wrap" role="group" aria-label="' + esc(f.label) + '">' +
        list.map(o => '<button type="button" class="pchip' + (o.sug ? ' sug' : '') + '" data-fk="' + f.key + '" data-fv="' + esc(o.value) + '" aria-pressed="' + (o.value === '' ? val == null || val === '' : val != null && String(o.value) === String(val)) + '">' +
          (o.emoji ? '<span class="e">' + o.emoji + '</span>' : '') + '<span>' + esc(o.label) + '</span></button>').join('') +
        (f.newCat ? '<button type="button" class="pchip ghost" data-newcat="' + f.key + '">+ New</button>' : '') +
        (!list.length && !f.newCat ? '<span class="hint">' + esc(f.empty || 'Nothing to pick yet.') + '</span>' : '') + '</div>';
    } else if (f.type === 'check') {
      inner = '<button type="button" class="pss-sw" role="switch" data-sw="' + f.key + '" aria-checked="' + !!Number(val) + '"><span>' + esc(f.label) + (f.text ? '<small>' + esc(f.text) + '</small>' : '') + '</span><i></i></button>';
    } else if (f.type === 'date') {
      row = true;
      inner = rowLab + App.dateInput(' id="' + id + '" data-fi="' + f.key + '"', val || '').replace('inputmode="numeric"', 'inputmode="none"').replace('placeholder="dd-mm-yyyy"', 'placeholder="Pick a date"');
    } else if (f.type === 'month') {
      row = true;
      inner = rowLab + '<input type="month" id="' + id + '" data-fi="' + f.key + '" value="' + esc(val || '') + '">';
    } else if (f.type === 'custom') {                                // a field that draws itself (an event's Shared trip, p99)
      inner = f.html(v);
    } else if (f.type === 'dayrule') {
      inner = '<div class="qa-cap">' + esc(f.label) + '</div><div data-drhost="' + f.key + '"></div>';
    } else {
      const t = f.type === 'email' ? 'email' : f.type === 'pin' ? 'password' : 'text';
      const im = f.inputmode ? ' inputmode="' + f.inputmode + '"' : f.type === 'money' || f.type === 'num' ? ' inputmode="decimal"' : f.type === 'int' || f.type === 'pin' ? ' inputmode="numeric"' : f.type === 'email' ? ' inputmode="email"' : '';
      row = true;
      inner = rowLab + '<input type="' + t + '" id="' + id + '" data-fi="' + f.key + '"' + im + ph + ' autocomplete="off"' + (f.maxlength ? ' maxlength="' + f.maxlength + '"' : '') +
        (f.autofocus && isNew ? ' autofocus' : '') + (f.type === 'money' ? ' data-money' : '') + ' value="' + esc(val == null ? '' : f.type === 'money' && val !== '' ? App.groupINR(val) : val) + '">';
    }
    const hint = typeof f.hint === 'function' ? f.hint(v) : f.hint;          // a function: a live line, redrawn as you type
    return '<div class="pss-f' + (row ? ' pss-row' : f.half ? ' half' : '') + '">' + inner + (typeof f.hint === 'function' ? '<div class="hint" data-hk="' + f.key + '">' + (hint || '') + '</div>' : hint ? '<div class="hint">' + hint + '</div>' : '') + '</div>';
  };
  let drawn = '';                                                    // which fields are on screen (some show only for what's typed)
  const draw = () => {
    let sec = null;
    drawn = shown().map(f => f.key).join();
    ff.innerHTML = shown().map(f => { let h = ''; if (f.sec && f.sec !== sec) { sec = f.sec; h = '<div class="pss-sec">' + esc(sec) + '</div>'; } return h + fieldHtml(f); }).join('');
    ff.querySelectorAll('[data-drhost]').forEach(h => { const k = h.dataset.drhost; App.dayRule.mount(h, v[k] || 1, c => { v[k] = c; }); });
    drawHead();
  };
  draw();
  const byKey = k => fields.find(f => f.key === k);
  ff.addEventListener('input', e => { const k = e.target.dataset.fi; if (!k) return; const f = byKey(k); v[k] = f.type === 'date' ? App.toIso(e.target.value) : e.target.value; if (f.type === 'pin') { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 8); v[k] = e.target.value; } drawHead();
    ff.querySelectorAll('[data-hk]').forEach(n => { const g = byKey(n.dataset.hk); if (g && typeof g.hint === 'function') n.innerHTML = g.hint(v) || ''; });
    if (shown().map(x => x.key).join() !== drawn) {                 // a field came or went (the invite switch, once an email is typed)
      const id = e.target.id, a = e.target.selectionStart, b = e.target.selectionEnd;
      draw();
      const back = id && ff.querySelector('#' + id);
      if (back) { back.focus(); try { back.setSelectionRange(a, b); } catch (ex) { /* not a text box */ } }
    }
  });
  ff.addEventListener('change', e => { const k = e.target.dataset.fi; if (k) v[k] = byKey(k).type === 'date' ? App.toIso(e.target.value) : e.target.value; });
  ff.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) { e.preventDefault(); e.target.blur(); } });
  ff.addEventListener('click', async e => {
    const cu = e.target.closest('[data-cu]');
    if (cu) { const f = byKey(cu.dataset.cu); if (f && f.click) { await f.click(cu, v); draw(); } return; }
    const nc = e.target.closest('[data-newcat]');
    if (nc) {
      const type = v.type || 'expense';
      const r = await App.form({ title: 'New ' + typeLabel(type).toLowerCase() + ' category', fields: [{ name: 'name', label: 'Name', required: true, full: true }], submit: 'Add' });
      if (r && r.name.trim()) { try { v[nc.dataset.newcat] = await App.ensureCategory(r.name.trim(), type); draw(); } catch (ex) { err.textContent = ex.message; } }
      return;
    }
    const sw = e.target.closest('[data-sw]');
    if (sw) { const k = sw.dataset.sw; v[k] = Number(v[k]) ? 0 : 1; sw.setAttribute('aria-checked', String(!!v[k])); const f = byKey(k); if (f.onPick) { f.onPick(v); draw(); } return; }
    const dd = e.target.closest('[data-ddk]');
    if (dd) return openList(byKey(dd.dataset.ddk), dd);
    const c = e.target.closest('[data-fk]'); if (!c) return;
    return pickVal(byKey(c.dataset.fk), c.dataset.fv, true);
  });
  const pickVal = async (f, raw, toggle) => {
    if (/^new:/.test(raw)) {                                         // a suggested category: made now, then picked
      const nm = raw.slice(4);
      try { v[f.key] = await App.ensureCategory(nm, v.type || 'expense'); } catch (ex) { err.textContent = ex.message; return; }
      if (f.fillName && !String(v.name || '').trim()) v.name = nm;
      if (f.onPick) f.onPick(v);
      return draw();
    }
    const val = raw === '' && f.ref ? null : f.ref ? Number(raw) : raw;
    if (f.fillName && val && !String(v.name || '').trim()) v.name = (App.opt.categories || []).find(x => x.id === val) ? App.nameOf('categories', val) : v.name;
    v[f.key] = toggle && String(v[f.key]) === String(val) && !f.required ? (f.ref ? null : '') : val;
    if (f.onPick) f.onPick(v);
    draw();
  };
  /* the list under a dropdown row (the entry screen's menu): search when long, the most used categories first, the rest A–Z */
  let menu = null;
  const closeList = () => { if (menu) { menu.remove(); menu = null; } ff.querySelectorAll('.pss-dd.open').forEach(x => x.classList.remove('open')); };
  const openList = (f, anchor) => {
    const again = menu && menu.dataset.k === f.key; closeList(); if (again) return;
    const list = optsOf(f), val = v[f.key];
    const on = o => (o.value === '' ? val == null || val === '' : val != null && String(o.value) === String(val));
    const item = o => '<button type="button" class="qa-ddi' + (on(o) ? ' on' : '') + '" data-lv="' + esc(o.value) + '" data-q="' + esc(String(o.label).toLowerCase()) + '">' + (o.emoji ? '<span class="e">' + o.emoji + '</span>' : '') + '<span>' + esc(o.label) + '</span>' + (on(o) ? '<i aria-hidden="true">✓</i>' : '') + '</button>';
    const real = list.filter(o => !o.sug), sug = list.filter(o => o.sug);
    let body;
    if (f.newCat && real.length > 6) {
      const use = App.catUse ? App.catUse() : {};
      const top = real.filter(o => o.value !== '' && use[o.value]).sort((a, b) => use[b.value] - use[a.value]).slice(0, 4);
      const rest = real.filter(o => !top.includes(o)).sort((a, b) => (a.value === '') - (b.value === '') ? (a.value === '' ? -1 : 1) : String(a.label).localeCompare(String(b.label)));
      body = (top.length ? '<div class="qa-ddh" data-grp>Most used</div>' + top.map(item).join('') + '<div class="qa-ddh" data-grp>All</div>' : '') + rest.map(item).join('');
    } else body = real.map(item).join('');
    if (sug.length) body += '<div class="qa-ddh" data-grp>Tap to add</div>' + sug.map(item).join('');
    if (f.newCat) body += '<button type="button" class="qa-ddi pss-new" data-lnew><span>+ New category</span></button>';
    menu = document.createElement('div'); menu.className = 'qa-ddm pss-ddm'; menu.dataset.k = f.key; menu.setAttribute('role', 'menu');
    menu._close = closeList;                                        // a tap outside the sheet closes it properly (core/core.js)
    if (f.custom) body += '<button type="button" class="qa-ddi pss-new" data-lcustom hidden><span></span></button><div class="qa-ddh pss-cust" data-lhint>Not in the list? Type its name above.</div>';
    menu.innerHTML = '<div class="qa-ddh">' + esc(lbl(f)) + '</div>' + (list.length > 8 || f.custom ? '<input type="search" class="qa-ddq" data-lsearch placeholder="' + esc(f.custom ? 'Search or type a ' + f.custom + ' name' : 'Search ' + lbl(f).toLowerCase()) + '" autocomplete="off">' : '') + '<div data-litems>' + body + '</div>';
    d.appendChild(menu); anchor.classList.add('open');
    App.placeMenu(menu, d, anchor);                                  // right by the field, as wide as its longest item
    const q = menu.querySelector('[data-lsearch]');
    if (q) q.addEventListener('input', () => { const t = q.value.trim().toLowerCase(); menu.querySelectorAll('[data-lv]').forEach(b => { b.hidden = !!t && !b.dataset.q.includes(t); }); menu.querySelectorAll('[data-grp]').forEach(g => { g.hidden = !!t; });
      const cu = menu.querySelector('[data-lcustom]'); if (!cu) return;                 // a name that is not in the list: use it as typed
      const exact = list.some(o => String(o.label).toLowerCase() === t); cu.hidden = !t || exact; cu.firstChild.textContent = '+ Use “' + q.value.trim() + '”';
      const h = menu.querySelector('[data-lhint]'); if (h) h.hidden = !!t; });
    if (q && f.custom) { q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const t = q.value.trim(); if (!t) return; const hit = list.find(o => String(o.label).toLowerCase() === t.toLowerCase()); closeList(); pickVal(f, hit ? String(hit.value) : t, false); } }); setTimeout(() => q.focus(), 30); }
    menu.addEventListener('click', async e => {
      if (e.target.closest('[data-lnew]')) { closeList(); const type = v.type || 'expense';
        const r2 = await App.form({ title: 'New ' + typeLabel(type).toLowerCase() + ' category', fields: [{ name: 'name', label: 'Name', required: true, full: true }], submit: 'Add' });
        if (r2 && r2.name.trim()) { try { v[f.key] = await App.ensureCategory(r2.name.trim(), type); if (f.onPick) f.onPick(v); draw(); } catch (ex) { err.textContent = ex.message; } }
        return; }
      if (e.target.closest('[data-lcustom]')) { const t = menu.querySelector('[data-lsearch]').value.trim(); closeList(); if (t) pickVal(f, t, false); return; }
      const b = e.target.closest('[data-lv]'); if (!b) return;
      closeList(); pickVal(f, b.dataset.lv, false);
    });
  };
  d.addEventListener('pointerdown', e => { if (menu && !menu.contains(e.target) && !e.target.closest('[data-ddk]')) closeList(); }, true);
  d.querySelector('.bs-body').addEventListener('scroll', () => closeList(), { passive: true });
  const collect = () => {
    const out = {};
    for (const f of shown()) {
      let x = v[f.key];
      if (f.type === 'money' || f.type === 'num' || f.type === 'int') {
        const n = parseAmt(x);
        if (String(x == null ? '' : x).trim() === '') { if (f.required) return f.label + ' is required'; x = ''; }
        else if (!isFinite(n)) return f.label + ' must be a number';
        else x = f.type === 'int' ? Math.round(n) : n;
      } else if (f.type === 'date') {
        x = x ? App.toIso(x) : '';
        if (x && !/^\d{4}-\d{2}-\d{2}$/.test(x)) return f.label + ': type the date as dd-mm-yyyy';
        if (!x && f.required) return f.label + ' is required';
      } else if (f.type === 'month') {
        x = x || '';
        if (!x && f.required) return f.label + ' is required';
      } else if (f.type === 'check') x = Number(x) ? 1 : 0;
      else if (f.type === 'dayrule') x = x && typeof x === 'object' ? App.dayRule.code(x) : (Number(x) || 1);   // the picker hands back the code itself (coding it again made every day "first Monday")
      else if (f.type === 'chips') { if (x === '' || x == null) { if (f.required) return 'Pick ' + f.label.toLowerCase(); x = f.ref ? null : ''; } }
      else { x = String(x == null ? '' : x).trim(); if (!x && f.required) return f.label + ' is required'; }
      out[f.key] = x;
    }
    return out;
  };
  let busy = false;
  const setBusy = on => { busy = on; d.querySelectorAll('.qa-foot .btn').forEach(b => { b.disabled = on; }); };
  d.querySelector('[data-save]').onclick = async () => {
    if (busy) return;
    const b = collect();
    if (typeof b === 'string') { err.textContent = b; return; }
    err.textContent = ''; setBusy(true);
    try { const msg = await save(b, v); d.close2(); App.toast(msg || 'Saved'); App.refresh(); }
    catch (ex) { err.textContent = ex.message; setBusy(false); }
  };
  const db = d.querySelector('[data-del]');
  if (db) db.onclick = async () => {
    if (!(await App.confirm(del.message, { okLabel: delLabel, danger: true, title: del.title || 'Delete this?' }))) return;
    setBusy(true);
    try { const msg = await del.run(); d.close2(); App.toast(msg || 'Deleted'); App.refresh(); }
    catch (ex) { err.textContent = ex.message; setBusy(false); }
  };
  return d;
}

/* create / update / delete on /api/setup/<table>, then reload the lookups */
const setup = {
  add: async (table, body) => { const r = await App.api.post('/api/setup/' + table, body); await App.loadOptions(); return r.row; },
  put: async (table, id, body) => { const r = await App.api.put('/api/setup/' + table + '/' + id, body); await App.loadOptions(); return r.row; },
  del: async (table, id) => { const r = await App.api.del('/api/setup/' + table + '/' + id); await App.loadOptions(); return r.archived ? 'In use, so it was hidden instead of deleted' : 'Deleted'; },
};
/* the usual open-a-sheet for one setup table */
const openSetup = ({ table, what, row, fields, defaults, params = {}, after, delMessage, name, afterDel, head, title }) => {
  const isNew = !row;
  return editSheet({
    title: title || (isNew ? 'New ' + what : 'Edit ' + what), isNew, head, fields: isNew ? fields.filter(f => f.key !== 'active') : fields,
    values: isNew ? Object.assign({}, defaults ? defaults() : {}) : row,
    save: async b => {
      const saved = isNew ? await setup.add(table, Object.assign({}, params, b)) : await setup.put(table, row.id, b);
      return (after && (await after(saved, isNew, b))) || (isNew ? 'Added' : 'Saved');
    },
    del: isNew ? null : { title: 'Delete ' + ((name && name(row)) || 'this ' + what) + '?', message: delMessage || 'This is removed.', run: async () => { const m = await setup.del(table, row.id); if (afterDel) afterDel(m); return m; } },
  });
};
const activeField = text => ({ key: 'active', label: 'Shown in lists', type: 'check', text: text || 'Turn off to hide it without losing its history' });
const inUseMsg = 'If it is already used somewhere, it is hidden instead, so old entries keep it.';

/* ---------- banks and cards (#16): the Bank list (type one that is not there), the Card list, and a card drawn in its look ---------- */
const bankOpts = v => { const all = App.BANKS || [];
  const list = v.kind === 'wallet' ? all.filter(b => b.kind === 'wallet').concat(all.filter(b => b.kind !== 'wallet')) : all.filter(b => b.kind !== 'wallet');
  return list.map(b => ({ value: b.name, label: b.name })); };
const cardOpts = v => {
  if (!App.cardLook) return [];
  const auto = App.cardLook(Object.assign({}, v, { card_look: '' })), b = App.bankOf(v.provider, v.name, 'card');
  const out = [{ value: '', label: 'Auto' + (auto.card ? ': ' + auto.card : auto.bank ? ': ' + auto.bank + ' colours' : '') }];
  const cards = b ? App.cardsOf(b.id) : (App.BANKS || []).flatMap(x => App.cardsOf(x.id).map(c => Object.assign({}, c, { name: x.short + ' ' + c.name })));
  cards.forEach(c => out.push({ value: c.id, label: c.name }));
  if (b) out.push({ value: 'bank', label: b.name + ' colours' });
  (App.CARD_FINISHES || []).forEach(c => out.push({ value: c.id, label: c.name }));
  return out;
};
/* the account as a card: on the Accounts page and live at the top of its form */
const bigCard = (v, bal) => {
  if (!App.cardLook) return '';
  const lk = App.cardLook(v), isCard = v.kind === 'card', k = ACCT_KINDS.find(x => x[0] === v.kind) || ACCT_KINDS[0];
  const l4 = String(v.last4 || '').trim();
  return '<div class="lk-card' + (lk.light ? ' lt' : '') + (lk.edge ? ' edge' : '') + '" style="' + App.cardStyle(lk) + '">' +
    '<span class="lk-bk">' + esc(lk.bankShort || k[1].toUpperCase()) + '</span>' + (lk.metal ? '<span class="lk-mt">metal</span>' : '') +
    '<span class="lk-cn">' + esc(lk.card || v.name || k[1]) + '</span>' + (isCard || v.kind === 'bank' ? '<span class="lk-chip"></span>' : '') +
    (v.kind !== 'cash' ? '<span class="lk-num">' + (isCard ? '•••• •••• •••• ' : '•••• ') + esc(l4 || '••••') + '</span>' : '') +
    (isCard && String(v.name_on_card || '').trim() ? '<span class="lk-hn">' + esc(String(v.name_on_card).trim().toUpperCase()) + '</span>' : '') +
    (lk.net ? '<i class="lk-nw">' + esc(lk.net) + '</i>' : '') + '</div>';
};

/* the card form's due-day line: when the bill falls due, from the statement day and the due day */
const nth = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const dueLine = v => {
  const sd = Number(v.statement_day), dd = Number(v.due_day);
  if (!(dd >= 1 && dd <= 31)) return 'The day of the month the bill must be paid by (the payment due date on the statement). Home shows the bill a week before.';
  if (!(sd >= 1 && sd <= 31)) return 'Pay by the ' + nth(dd) + '. Add the statement day too, so the app knows which bill it is.';
  return 'Statement on the ' + nth(sd) + ', pay by the ' + nth(dd) + (dd > sd ? ' of the same month' : ' of the next month') + '. Home shows the bill a week before.';
};

/* ---------- field sets (match pages/settings*.js) ---------- */
const F = {
  people: () => [
    { key: 'name', label: 'Name', type: 'text', required: true, autofocus: true, placeholder: 'Name' },
    { key: 'relation', label: 'Relation', type: 'chips', options: () => RELATIONS.map(r => ({ value: r, label: r })) },
    { key: 'email', label: 'Google account', type: 'email', placeholder: 'name@gmail.com', hint: 'The Gmail address this person signs in with, so the app knows who is adding an entry.' },
    { key: 'earns', label: 'Earns', type: 'check', text: 'Has an income of their own' },
    { key: '_inv', label: 'Invite them to the app', type: 'check', text: 'Lets this Google account into the family and opens your share menu with the download link',
      show: v => !!App.family && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v.email || '').trim()) && !v.joined && !isMe(v) },
    activeField(),
  ],
  accounts: () => [
    { key: 'name', label: 'Name', type: 'text', required: true, autofocus: true, placeholder: 'Savings account' },
    { key: 'kind', label: 'Kind', type: 'chips', required: true, options: () => opts(ACCT_KINDS) },
    { key: 'provider', label: v => (v.kind === 'wallet' ? 'Wallet' : v.kind === 'card' ? 'Bank (card issuer)' : 'Bank'), type: 'chips', list: true, custom: 'bank', pickText: 'Pick or type', show: v => v.kind !== 'cash',
      options: v => bankOpts(v), onPick: v => { const c = App.cardById && App.cardById(v.card_look); if (c && c.bank) { const b = App.bankOf(v.provider, '', 'card'); if (b && b.id !== c.bank) v.card_look = ''; } } },
    { key: 'card_look', label: 'Card', type: 'chips', list: true, show: v => v.kind === 'card', options: v => cardOpts(v), hint: 'Found from the name and bank. Pick it if it guessed wrong, or a finish for a card not in the list.' },
    { key: 'network', label: 'Network', type: 'chips', show: v => v.kind === 'card', options: () => (App.NETWORKS || []).map(([k, l]) => ({ value: k, label: l })) },
    { key: 'last4', label: 'Last 4 digits', type: 'int', half: true, maxlength: 4, asText: true, show: v => v.kind === 'bank' || v.kind === 'card' },
    { key: 'name_on_card', label: 'Name on card', type: 'text', half: true, maxlength: 26, placeholder: 'Optional', show: v => v.kind === 'card' },
    { key: 'owner_id', label: 'Owner', type: 'chips', ref: true, options: peopleOf('owner_id'), empty: 'Add people in Family first.' },
    { key: 'opening_balance', label: 'Opening balance', type: 'money', half: true, placeholder: '0' },
    { key: 'opening_date', label: 'As of', type: 'date', half: true },
    { key: 'credit_limit', label: 'Card limit', type: 'money', show: v => v.kind === 'card', placeholder: '0' },
    { key: 'statement_day', label: 'Statement day', type: 'int', half: true, maxlength: 2, placeholder: 'e.g. 18', show: v => v.kind === 'card', hint: 'The day of the month the statement is made (printed on it). The card is closed off on this day.' },
    { key: 'due_day', label: 'Due day', type: 'int', half: true, maxlength: 2, placeholder: 'e.g. 5', show: v => v.kind === 'card', hint: dueLine },
    { key: 'note', label: 'Note', type: 'text' },
    activeField(),
  ],
  categories: () => [
    { key: 'name', label: 'Category', type: 'text', required: true, autofocus: true, placeholder: 'Groceries' },
    { key: 'type', label: 'Type', type: 'chips', required: true, options: () => opts(TYPES) },
    { key: 'budget', label: 'Monthly budget', type: 'money', placeholder: '0', hint: 'What you expect to spend or receive in a month. Cash flow uses it.' },
    activeField(),
  ],
  loans: () => [
    { key: 'name', label: 'Name', type: 'text', required: true, autofocus: true, placeholder: 'Home loan', sec: 'Loan' },
    { key: 'kind', label: 'Kind', type: 'chips', required: true, options: loanKinds, sec: 'Loan' },
    { key: 'lender', label: 'Lender', type: 'text', sec: 'Loan', placeholder: 'Bank name' },
    { key: 'borrower_id', label: 'Borrower', type: 'chips', ref: true, options: peopleOf('borrower_id'), sec: 'Loan' },
    { key: 'principal', label: 'Amount', type: 'money', required: true, sec: 'Loan' },
    { key: 'rate', label: 'Rate % a year', type: 'num', required: true, half: true, sec: 'Loan' },
    { key: 'tenure_months', label: 'Tenure (months)', type: 'int', required: true, half: true, sec: 'Loan', hint: '' },
    { key: 'start_date', label: 'Start date', type: 'date', required: true, sec: 'Loan', hint: 'Tenure is the number of EMIs, counted from the first EMI month.' },
    { key: 'repay', label: 'Paying', type: 'chips', options: () => opts(REPAY), sec: 'Repayment', hint: 'Interest only: the interest each month (or more, if you choose to pay more). Principal at the end: no EMIs; the principal is paid in one go with the last interest, as with most gold loans.' },
    { key: 'interest_until', label: 'Interest only until', type: 'month', sec: 'Repayment', show: v => v.repay === 'interest', hint: 'The last month of interest only; the full EMI starts the month after. Leave empty if there is no end yet.' },
    { key: 'interest_until', label: 'Principal due in', type: 'month', sec: 'Repayment', show: v => v.repay === 'bullet', hint: 'The month the principal left is paid, with the last interest (for 12 months from a November start: next November). Empty: the tenure.' },
    { key: 'pay_monthly', label: 'I pay each month', type: 'money', sec: 'Repayment', show: v => v.repay === 'interest' || v.repay === 'bullet', placeholder: 'just the interest', hint: 'Anything above the interest brings the principal down, so the next month’s interest is a little less.' },
    { key: 'emi_day', label: 'Payment day', type: 'int', sec: 'Repayment', placeholder: '1', show: v => v.repay === 'bullet', hint: 'The day of the month you pay the interest. The first payment covers only the days from the start date.' },
    { key: 'emi_start', label: 'First EMI month', type: 'month', half: true, sec: 'EMI', show: v => v.repay !== 'bullet' },
    { key: 'emi_day', label: 'EMI day', type: 'int', half: true, sec: 'EMI', placeholder: '5', show: v => v.repay !== 'bullet' },
    { key: 'emi_amount', label: 'EMI (0 = calculate)', type: 'money', sec: 'EMI', show: v => v.repay !== 'bullet', placeholder: '0', hint: 'Leave at 0 and it is worked out from the amount, rate and tenure.' },
    { key: 'disbursal', label: 'Releases', type: 'chips', options: () => opts(DISB), sec: 'Releases', hint: 'For a flat under construction pick <b>In stages</b>, then add the stages on the loan screen. Until the first EMI month you pay only pre-EMI interest.' },
    { key: 'prepay_plan', label: 'Prepay plan', type: 'chips', options: () => opts(PREPAY), sec: 'Prepayments' },
    { key: 'prepay_amount', label: 'Prepay ₹', type: 'money', sec: 'Prepayments', show: v => !!v.prepay_plan && v.prepay_plan !== 'none' },
    { key: 'track_from', label: 'Tracking from', type: 'date', sec: 'Already running?', hint: 'For a loan that was running before this app: the date you start entering its payments here, and below what the bank statement said you still owed on that date. Leave both empty for a new loan.' },
    { key: 'track_balance', label: 'Balance then', type: 'money', sec: 'Already running?' },
    { key: 'note', label: 'Note', type: 'text', sec: 'Already running?' },
    Object.assign(activeField(), { sec: 'Already running?' }),
  ],
  /* money borrowed from family or friends (#20): a loan with no bank, no interest and no EMIs */
  borrow: () => [
    { key: 'name', label: 'From (who lent it)', type: 'text', required: true, autofocus: true, placeholder: 'Name', sec: 'Borrowed' },
    { key: 'lender', label: 'They are', type: 'chips', options: () => opts([['family', 'Family'], ['friend', 'Friend'], ['other', 'Other']]), sec: 'Borrowed' },
    { key: 'borrower_id', label: 'Borrower', type: 'chips', ref: true, options: peopleOf('borrower_id'), sec: 'Borrowed' },
    { key: 'principal', label: 'Amount', type: 'money', required: true, half: true, sec: 'Borrowed' },
    { key: 'start_date', label: 'Borrowed on', type: 'date', required: true, half: true, sec: 'Borrowed' },
    { key: 'account_id', label: 'Came into', type: 'chips', ref: true, sec: 'Borrowed',
      options: v => [{ value: '', label: 'Not into an account' }].concat(pick('accounts', v.account_id, a => a.kind !== 'card').map(a => ({ value: a.id, label: a.name }))),
      hint: 'The money is added to that account but is not income. Pick “Not into an account” if they paid someone for you.' },
    { key: 'give_back', label: 'Plan', type: 'chips', sec: 'Giving back', options: () => opts([['whenever', 'Whenever possible'], ['monthly', 'A fixed amount each month'], ['by_date', 'All by a date']]),
      hint: 'No interest and no EMIs. A monthly amount or a date puts it in the next-12-months plan; whenever possible leaves it out.' },
    { key: 'pay_monthly', label: 'Each month', type: 'money', half: true, sec: 'Giving back', show: v => v.give_back === 'monthly' },
    { key: 'emi_day', label: 'On day', type: 'int', half: true, maxlength: 2, placeholder: '1', sec: 'Giving back', show: v => v.give_back === 'monthly' },
    { key: 'back_by', label: v => (v.give_back === 'by_date' ? 'Give back by' : 'Hope to give back by'), type: 'month', sec: 'Giving back', show: v => v.give_back !== 'monthly',
      placeholder: 'Optional' },
    { key: 'given_before', label: 'Given back so far', type: 'money', placeholder: '0', sec: 'Already running?', hint: 'For money borrowed before you started using RuPeace: what you have given back until now.' },
    { key: 'note', label: 'Note', type: 'text', placeholder: 'What it was for', sec: 'Already running?' },
    Object.assign(activeField(), { sec: 'Already running?' }),
  ],
  stages: () => [
    { key: 'label', label: 'Stage', type: 'text', autofocus: true, placeholder: 'Stage name' },
    { key: 'due_date', label: 'Due date', type: 'date', required: true, half: true },
    { key: 'amount', label: 'Amount', type: 'money', required: true, half: true },
    { key: 'released_date', label: 'Released on', type: 'date', hint: 'Fill this when the bank actually pays the builder.' },
  ],
  rates: () => [
    { key: 'from_date', label: 'From', type: 'date', required: true, half: true },
    { key: 'rate', label: 'Rate %', type: 'num', required: true, half: true },
    { key: 'note', label: 'Note', type: 'text', placeholder: 'Repo cut' },
    { key: 'effect', label: 'Your bank will', type: 'chips', options: () => opts([['months', 'Keep the EMI, change the months'], ['emi', 'Change the EMI, keep the months']]),
      hint: 'Most banks keep the EMI and add months when the rate rises. If yours raised the EMI instead, pick the second: the app works out the new EMI so the loan still ends in the same month.' },
  ],
  places: () => [
    { key: 'name', label: 'Name', type: 'text', required: true, autofocus: true, placeholder: 'Mutual fund SIP' },
    { key: 'kind', label: 'Kind', type: 'chips', required: true, options: savKinds },
    { key: 'provider', label: 'Provider', type: 'text', placeholder: 'Fund house or broker' },
    { key: 'owner_id', label: 'Owner', type: 'chips', ref: true, options: peopleOf('owner_id') },
    { key: 'opening_value', label: 'Opening value', type: 'money', half: true, placeholder: '0' },
    { key: 'opening_date', label: 'Opening date', type: 'date', half: true },
    { key: 'monthly_target', label: 'Monthly target', type: 'money', placeholder: '0', hint: 'What you plan to put in each month. Cash flow uses it.' },
    { key: 'maturity_date', label: 'Maturity', type: 'date' },
    { key: 'note', label: 'Note', type: 'text' },
    activeField(),
  ],
  values: () => [
    { key: 'date', label: 'Date', type: 'date', required: true, half: true },
    { key: 'value', label: 'Value', type: 'money', required: true, half: true, autofocus: true, placeholder: 'Worth then' },
    { key: 'note', label: 'Note', type: 'text', placeholder: 'e.g. CAS statement' },
  ],
  /* recurring and planned one-offs: a ledger-like row */
  catField: (key = 'category_id', fillName) => ({ key, label: 'Category', type: 'chips', ref: true, newCat: true, fillName,
    options: v => {
      const t = v.type || 'expense', have = pick('categories', v[key], c => c.type === t);
      const names = new Set(have.map(c => c.name.toLowerCase()));
      return have.map(c => ({ value: c.id, label: c.name, emoji: App.iconFor(c.name, c.type) }))
        .concat((SUGGEST[t] || []).filter(n => !names.has(n.toLowerCase())).map(n => ({ value: 'new:' + n, label: n, emoji: App.iconFor(n, t), sug: true })));
    } }),
  recurring: () => [
    { key: 'type', label: 'Type', type: 'chips', required: true, options: () => opts(TYPES), onPick: v => {
      const c = (App.opt.categories || []).find(x => x.id === v.category_id); if (c && c.type !== v.type) v.category_id = null;
      if (v.type !== 'transfer') v.to_account_id = null;
    } },
    F.catField('category_id', true),
    { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'What it is called' },
    { key: 'amount', label: 'Amount', type: 'money', required: true },
    { key: 'person_id', label: v => (v.type === 'income' ? 'Got by' : 'Paid by'), type: 'chips', ref: true, options: byOf('person_id'), onPick: v => {   // their own accounts only: a shared one, or one they own
      const a = (App.opt.accounts || []).find(x => x.id === v.account_id); if (a && a.owner_id && v.person_id && String(a.owner_id) !== String(v.person_id)) v.account_id = null;
    } },
    { key: 'for_id', label: 'Paid for', type: 'chips', ref: true, show: v => (v.type || 'expense') === 'expense', options: v => [{ value: '', label: 'Family', emoji: App.ico('home') }].concat(peopleOf('for_id')(v)) },
    { key: 'method', label: 'Paid via', type: 'chips', list: true, options: () => (App.opt.choices.methods || []).map(m => ({ value: m, label: m })), onPick: v => {
      const a = (App.opt.accounts || []).find(x => x.id === v.account_id); if (a && v.method === 'Credit card' && a.kind !== 'card') v.account_id = null;
    } },
    { key: 'account_id', label: 'Account / card', type: 'chips', ref: true, options: v => ownAccts(v, a => v.method !== 'Credit card' || a.kind === 'card').map(a => ({ value: a.id, label: a.name + (a.last4 ? ' ••' + a.last4 : '') })),
      onPick: v => { if (v.to_account_id === v.account_id) v.to_account_id = null; } },
    { key: 'to_account_id', label: 'To account', type: 'chips', ref: true, show: v => v.type === 'transfer', options: v => pick('accounts', v.to_account_id, a => a.id !== v.account_id || a.id === v.to_account_id).map(a => ({ value: a.id, label: a.name })) },
    { key: 'loan_id', label: 'Loan', type: 'chips', ref: true, show: v => v.type === 'loan', options: v => pick('loans', v.loan_id).map(l => ({ value: l.id, label: l.name })), empty: 'Add a loan first.' },
    { key: 'loan_part', label: 'Part', type: 'chips', show: v => v.type === 'loan', options: () => opts(PARTS) },
    { key: 'savings_id', label: 'Savings place', type: 'chips', ref: true, show: v => v.type === 'savings', options: v => pick('savings', v.savings_id).map(s => ({ value: s.id, label: s.name })), empty: 'Add a savings place first.' },
    { key: 'frequency', label: 'Frequency', type: 'chips', required: true, options: () => opts(FREQ), sec: 'When' },
    { key: 'day', label: 'When in the month', type: 'dayrule', sec: 'When' },
    { key: 'start_month', label: 'Start month', type: 'month', half: true, sec: 'When' },
    { key: 'end_month', label: 'End month', type: 'month', sec: 'When', hint: 'Leave empty if it has no end.' },
    Object.assign(activeField('Turn off to stop it coming back, without deleting it'), { sec: 'When' }),
  ],
  planned: () => [
    { key: 'month', label: 'Month', type: 'month', required: true },
    { key: 'type', label: 'Type', type: 'chips', required: true, options: () => opts(TYPES.filter(t => t[0] !== 'transfer')), onPick: v => {
      const c = (App.opt.categories || []).find(x => x.id === v.category_id); if (c && c.type !== v.type) v.category_id = null;
    } },
    F.catField(),
    { key: 'description', label: 'Description', type: 'text', placeholder: 'What it is for' },
    { key: 'amount', label: 'Amount', type: 'money', required: true },
    { key: 'person_id', label: v => (v.type === 'income' ? 'Got by' : 'Paid by'), type: 'chips', ref: true, options: byOf('person_id') },
    { key: 'note', label: 'Note', type: 'text' },
  ],
};
/* last 4 stays text (keeps leading zeros) */
const fixLast4 = fields => fields.map(f => (f.asText ? Object.assign({}, f, { type: 'text', inputmode: 'numeric' }) : f));

/* ---------- recurring: when does it next come round? ---------- */
const nextDue = App.nextDue = rec => {
  if (rec.active === 0) return null;
  const today = App.today(), cur = thisMonth(), start = rec.start_month || cur, step = rec.frequency === 'quarterly' ? 3 : rec.frequency === 'yearly' ? 12 : 1;
  for (let k = 0; k < 40; k++) {
    const m = App.addMonths(cur, k);
    if (m < start) continue;
    if (rec.end_month && m > rec.end_month) return null;
    if ((mIdx(m) - mIdx(start)) % step) continue;
    const day = App.dayRule.dayIn(rec.day, Number(m.slice(0, 4)), Number(m.slice(5, 7)));
    const iso = m + '-' + String(day).padStart(2, '0');
    if (iso >= today) return iso;
  }
  return null;
};

/* ================= screens ================= */
const S = {};

/* ---------- hub ---------- */
/* Family Setup's page is gone: its three lines (Family, Accounts and cards, Categories and budgets) sit right on Account
   under "Family" (approved: p92 B, on Account). An old link to it opens Account. */
S.hub = async () => { location.replace('#/account'); };
/** the notes under Accounts and cards (how many, bank and cash, card due) and Categories and budgets (how many, over budget this month) */
const setupNotes = async () => {
  const [led] = await settled([App.api.get('/api/ledger?' + App.qs(monthRange()))]);
  const accts = (App.opt.accounts || []).filter(a => a.active !== 0);
  const bal = led ? (led.balances || []).filter(a => a.active !== 0) : [];
  const cash = bal.filter(a => a.kind !== 'card').reduce((s, a) => s + a.balance, 0);
  const due = bal.filter(a => a.kind === 'card' && a.balance < 0).reduce((s, a) => s - a.balance, 0);
  const cats = (App.opt.categories || []).filter(c => c.active !== 0);
  const spent = {}; if (led) led.entries.forEach(e => { if (e.status === 'done' && e.category_id) spent[e.category_id] = (spent[e.category_id] || 0) + e.amount; });
  const over = cats.filter(c => c.type === 'expense' && c.budget > 0 && (spent[c.id] || 0) > c.budget).length;
  return { acc: accts.length ? esc(accts.length + ' · ' + App.lakh(cash) + (due ? ' · ' + App.money(due) + ' card due' : '')) : 'Banks, cards, cash',
    cat: cats.length ? cats.length + (over ? ' · <span style="color:var(--bad)">' + over + ' over budget</span>' : ' · this month vs budget') : 'What money goes on' };
};

/* ---------- Family ---------- */
const isMe = p => { const me = App.me && App.me(); return !!(me && p && p.id != null && me.id === p.id); };
const okMail = m => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(m || '').trim());
const ago = iso => { const m = Math.max(0, (Date.now() - new Date(iso).getTime()) / 60000);
  return !isFinite(m) ? '' : m < 2 ? 'now' : m < 60 ? Math.round(m) + ' min' : m < 48 * 60 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d'; };
const waiting = p => !!(p && p.invited && !p.joined && p.email && p.active !== 0);
/** lets them in (Drive + the note), marks the person invited (adding them if they are not in Family yet) */
async function inviteOne({ email, name, relation, id }) {
  const r = await App.family.invite(email);
  const ppl = (App.opt && App.opt.people) || [], low = s => String(s || '').trim().toLowerCase(), now = new Date().toISOString();
  const p = ppl.find(x => low(x.email) === low(email)) || (id != null ? ppl.find(x => x.id === id) : null) || ppl.find(x => !x.email && name && low(x.name) === low(name));
  if (p) await setup.put('people', p.id, Object.assign({ email, invited: now, active: 1 }, relation && !p.relation ? { relation } : {}));
  else await setup.add('people', { name: name || email.split('@')[0], relation: relation || 'Other', email, earns: 0, active: 1, invited: now });
  return r;
}
/* Invite to your family (approved: A): name, Gmail, who they are; then the share menu, a QR code or the link */
App.inviteSheet = (pre = {}) => {
  if (!App.family) { location.hash = href('family'); return; }
  let rel = pre.relation && pre.relation !== 'Self' ? pre.relation : 'Spouse', doneFor = '';
  const d = App.bsheet({ title: 'Invite to your family', cls: 'qa pss-sheet sh-sheet', focus: pre.email ? false : undefined, body:
    '<p class="pss-lead">They install RuPeace, sign in with this Google account, and they’re in. No code to copy.</p>' +
    '<div class="pss-f"><label class="qa-cap" for="iv_name">Their name</label><input id="iv_name" maxlength="40" autocomplete="off" placeholder="Name" value="' + esc(pre.name || '') + '"' + (pre.email ? '' : ' autofocus') + '></div>' +
    '<div class="pss-f"><label class="qa-cap" for="iv_mail">Their Google account (Gmail)</label><input type="email" id="iv_mail" inputmode="email" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="name@gmail.com" value="' + esc(pre.email || '') + '"></div>' +
    '<div class="qa-cap">They are</div><div class="ph-wrap" role="group" aria-label="They are">' + RELATIONS.filter(r => r !== 'Self').map(r =>
      '<button type="button" class="pchip" data-rel="' + esc(r) + '" aria-pressed="' + (r === rel) + '"><span>' + esc(r) + '</span></button>').join('') + '</div>' +
    '<div class="qa-err" role="alert" data-err></div>' +
    '<button type="button" class="btn primary sh-wide" data-iv-go>' + App.shareIcons.share + '<span>Send invite</span></button>' +
    '<div class="sh-two"><button type="button" class="btn" data-iv-qr>' + App.shareIcons.qr + '<span>Show QR code</span></button>' +
      '<button type="button" class="btn" data-iv-copy>' + App.shareIcons.copy + '<span>Copy invite link</span></button></div>' +
    '<button type="button" class="sh-link" data-iv-app>Just want to share the app? Share RuPeace →</button>' });
  const err = d.querySelector('[data-err]'), btns = () => d.querySelectorAll('[data-iv-go],[data-iv-qr],[data-iv-copy]');
  d.querySelectorAll('[data-rel]').forEach(b => { b.onclick = () => { rel = b.dataset.rel; d.querySelectorAll('[data-rel]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }; });
  const ready = async () => {
    const name = d.querySelector('#iv_name').value.trim(), email = d.querySelector('#iv_mail').value.trim().toLowerCase();
    if (!name) { err.textContent = 'Type their name'; return null; }
    if (!okMail(email)) { err.textContent = 'Type the Google email address they’ll sign in with'; return null; }
    if (doneFor === email) return email;
    err.textContent = ''; btns().forEach(b => { b.disabled = true; });
    try {
      const r = await inviteOne({ email, name, relation: rel, id: pre.id });
      doneFor = email; App.refresh();
      if (!r.noted) App.toast('Invited. If their app asks for a family code, it’s in Family.', true);
      return email;
    } catch (ex) { err.textContent = ex.message; return null; }
    finally { btns().forEach(b => { b.disabled = false; }); }
  };
  d.querySelector('[data-iv-go]').onclick = async () => { const em = await ready(); if (!em) return; d.close2(); App.share(App.family.message(em), 'Join our family on RuPeace'); };
  d.querySelector('[data-iv-copy]').onclick = async () => { const em = await ready(); if (!em) return; const ok = await App.copyText(App.family.message(em)); App.toast(ok ? 'Invite copied. Paste it anywhere.' : 'Could not copy.', !ok); };
  d.querySelector('[data-iv-qr]').onclick = async () => {
    const em = await ready(); if (!em) return;
    d.close2();
    App.qrSheet({ title: 'Scan to join ' + (App.family.name || 'the family'), sub: 'Then sign in with <b>' + esc(em) + '</b>. They’re added by themselves.', link: App.family.link(),
      foot: 'Invite for ' + em + ' · expires in 14 days', alt: { label: 'Send it instead', run: () => App.share(App.family.message(em), 'Join our family on RuPeace') } });
  };
  d.querySelector('[data-iv-app]').onclick = () => { d.close2(); App.shareApp(); };
  return d;
};
S.family = async el => {
  const { rows } = await App.api.get('/api/setup/people');
  const me = App.me();
  const r = p => row({ attrs: 'data-id="' + p.id + '"', av: p.name, avId: p.id, title: p.name + (me && me.id === p.id ? ' (you)' : ''), sub: [p.relation, p.earns ? 'Earns' : '', p.email].filter(Boolean).join(' · '), off: p.active === 0,
    tag: App.family && waiting(p) ? '<span class="fm-tag">Invited · ' + esc(ago(p.invited)) + '</span>' : '' });
  const act = rows.filter(p => p.active !== 0), hid = rows.filter(p => p.active === 0), wait = App.family ? act.filter(waiting) : [];
  el.innerHTML = top('Family', '#/account', plusBtn('a person')) +
    '<p class="pss-lead">Everyone who earns or spends. They are the "Paid by" and "Paid for" on each entry.</p>' +
    (act.length ? listCard(act.map(r)) : '<div class="ph-card ph-empty">Add yourself first, then the rest of the family.</div>') + hiddenBox(hid.map(r), 'person') +
    (wait.length ? '<div class="ph-card fm-wait"><div class="fm-cap">Waiting to join</div>' + wait.map(p => '<div class="fm-w"><span><b>' + esc(p.name) + '</b><small>' + esc(p.email) + '</small></span>' +
      '<div class="sh-two"><button type="button" class="btn" data-again="' + p.id + '">Send again</button><button type="button" class="btn" data-cancel="' + p.id + '">Cancel invite</button></div></div>').join('') + '</div>' : '') +
    (App.family ? '<button type="button" class="btn su-add fm-invite" data-invite>' + App.shareIcons.share + '<span>Invite to the family</span></button>' +
      '<details class="ph-card fm-alt"><summary>Joining with a family code instead</summary><p class="pss-lead">If their app doesn’t find the invite (say they signed in with a different Google account), they can tap Join in and paste this. Invite their Google account first.</p>' +
      '<code data-code>' + esc(App.family.code) + '</code><button type="button" class="btn" data-copy>' + App.shareIcons.copy + '<span>Copy code</span></button></details>' : '');
  const open = p => openSetup({ table: 'people', what: 'person', row: p, fields: F.people(), name: x => x.name, defaults: () => ({ _inv: 1 }),
    delMessage: (p ? p.name : '') + ' is removed from Family. ' + (p && p.email && App.family && !isMe(p) ? 'Their access to the family file in Google Drive is removed too. ' : '') + inUseMsg,
    after: async (saved, isNew, b) => {
      if (!(b && b._inv && App.family && okMail(b.email))) return null;
      const email = String(b.email).trim().toLowerCase();
      await inviteOne({ email, name: b.name, relation: b.relation, id: saved && saved.id });
      setTimeout(() => App.share(App.family.message(email), 'Join our family on RuPeace'), 260);
      return isNew ? 'Added · invite ready to send' : 'Saved · invite ready to send';
    },
    afterDel: () => { if (p && p.email && App.family && !isMe(p)) App.family.remove(p.email).then(gone => { if (gone) App.toast('Their access to the family file was removed'); }); } });
  el.addEventListener('click', async e => {
    if (e.target.closest('[data-copy]')) { const ok = await App.copyText(App.family.code); App.toast(ok ? 'Family code copied' : 'Could not copy.', !ok); return; }
    if (e.target.closest('[data-invite]')) return App.inviteSheet();
    const ag = e.target.closest('[data-again]'), cn = e.target.closest('[data-cancel]');
    if (ag || cn) {
      const p = rows.find(x => String(x.id) === (ag || cn).dataset[ag ? 'again' : 'cancel']); if (!p) return;
      const b = ag || cn; b.disabled = true;
      try {
        if (ag) { await inviteOne({ email: p.email, name: p.name, id: p.id }); App.share(App.family.message(p.email), 'Join our family on RuPeace'); App.refresh(); }
        else if (await App.confirm(p.name + ' won’t be able to open the family any more. They stay in Family, so their entries keep their name.', { okLabel: 'Cancel invite', cancelLabel: 'Keep it', danger: true, title: 'Cancel the invite?' })) {
          await App.family.cancel(p.email); await setup.put('people', p.id, { invited: '' }); App.toast('Invite cancelled'); App.refresh();
        }
      } catch (ex) { App.fail(ex); }
      b.disabled = false;
      return;
    }
    if (e.target.closest('[data-new]')) return open(null);
    const b = e.target.closest('[data-id]'); if (b) open(rows.find(x => String(x.id) === b.dataset.id));
  });
};

/* ---------- Accounts and cards: drawn like bank cards ---------- */
S.accounts = async el => {
  const [{ rows }, led] = await settled([App.api.get('/api/setup/accounts'), App.api.get('/api/ledger?' + App.qs(monthRange()))]);
  const bal = {}; ((led && led.balances) || []).forEach(a => { bal[a.id] = a.balance; });
  const card = a => {
    const k = ACCT_KINDS.find(x => x[0] === a.kind) || ACCT_KINDS[0], b = bal[a.id] || 0, isCard = a.kind === 'card';
    const owed = isCard ? Math.max(0, -b) : 0, lim = Number(a.credit_limit) || 0;
    const lk = App.cardLook ? App.cardLook(a) : null;                // the card's own look (#16)
    return '<button type="button" class="pss-bc' + (a.active === 0 ? ' off' : '') + (lk && lk.light && a.active !== 0 ? ' lt' : '') + (lk && lk.edge ? ' edge' : '') + '" style="' + (a.active === 0 || !lk ? '--g:var(' + (a.active === 0 ? '--pss-off' : '--pss-' + a.kind) + ')' : App.cardStyle(lk)) + '" data-id="' + a.id + '" aria-label="' + esc(a.name + ', ' + k[1]) + '">' +
      '<div class="top"><span>' + (lk && lk.bankShort ? '<b class="bk">' + esc(lk.bankShort) + '</b> · ' + esc(lk.card || k[1]) : k[2] + ' ' + esc(k[1]) + (a.provider ? ' · ' + esc(a.provider) : '')) + '</span>' +
        (lk && lk.net ? '<i class="nw">' + esc(lk.net) + '</i>' : a.kind === 'cash' ? '' : isCard ? '<span class="chipi" aria-hidden="true"></span>'
          : '<i class="kico" aria-hidden="true">' + App.ico(a.kind === 'wallet' ? 'wallet' : 'bank') + '</i>') + '</div>' +   // the chip is for cards only, as on Home
      '<div class="mid"><div class="k">' + (isCard ? (owed ? 'Card bill due' : b > 0 ? 'In credit' : 'Nothing due') : 'Balance') + '</div><div class="v">' + App.inr(isCard ? (owed || b) : b) + '</div>' +
        (isCard && lim ? '<div class="lim"><i style="width:' + Math.min(100, owed / lim * 100).toFixed(1) + '%"></i></div><div class="limt">Limit ' + App.money(lim) + ' · ' + App.money(Math.max(0, lim - owed)) + ' free</div>' : '') + '</div>' +
      '<div class="bot"><div><div class="nm">' + esc(a.name) + '</div><div class="ow">' + esc(personName(a.owner_id) || (a.kind === 'cash' ? 'Household' : '—')) + (a.active === 0 ? ' · hidden' : '') + '</div></div>' +
        (a.last4 ? '<span class="l4">•••• ' + esc(a.last4) + '</span>' : '') + '</div></button>';
  };
  const KORD = { cash: 0, bank: 1, wallet: 2, card: 3 };                // the same order as Home: cash, banks, wallets, cards (#28)
  const byKind = (x, y) => (KORD[x.kind] ?? 1) - (KORD[y.kind] ?? 1);
  const kq = qp('k'), mine = a => (kq === 'card' ? a.kind === 'card' : kq === 'bank' ? a.kind !== 'card' : true);   // ?k=bank / ?k=card: one kind only
  const act = rows.filter(a => a.active !== 0 && mine(a)).sort(byKind), hid = rows.filter(a => a.active === 0 && mine(a)).sort(byKind);
  const cash = act.filter(a => a.kind !== 'card').reduce((s, a) => s + (bal[a.id] || 0), 0);
  const due = act.filter(a => a.kind === 'card').reduce((s, a) => s + Math.max(0, -(bal[a.id] || 0)), 0);
  el.innerHTML = top(kq === 'card' ? 'Credit cards' : kq === 'bank' ? 'Bank accounts and cash' : 'Accounts and cards', '#/account', plusBtn(kq === 'card' ? 'a credit card' : 'an account or card')) +
    (act.length ? '<div class="ph-sum"><div><div class="k">Bank and cash</div><div class="v">' + App.money(cash) + '</div></div><div><div class="k">Cards due</div><div class="v' + (due ? ' neg' : '') + '">' + App.money(due) + '</div></div><div><div class="k">Accounts</div><div class="v">' + act.length + '</div></div></div>' +
      '<div class="pss-cards">' + act.map(card).join('') + '</div>' : '<div class="ph-card ph-empty">' + (kq === 'card' ? 'No credit cards yet.' : kq === 'bank' ? 'No bank accounts yet.' : 'Add your bank accounts, credit cards and cash. In an entry, "Account / card" picks from these.') + '</div>') +
    (hid.length ? '<details class="pss-hid"><summary>Hidden · ' + plural(hid.length, 'account') + '</summary><div class="pss-cards">' + hid.map(card).join('') + '</div></details>' : '');
  const open = a => openSetup({ table: 'accounts', what: a && a.kind === 'card' ? 'card' : 'account', row: a, fields: fixLast4(F.accounts()), name: x => x.name, head: v => bigCard(v, bal[v.id]),
    defaults: () => ({ kind: kq === 'card' ? 'card' : 'bank', opening_date: App.today() }), delMessage: (a ? a.name : '') + ' is removed. ' + inUseMsg });
  el.addEventListener('click', e => { if (e.target.closest('[data-new]')) return open(null); const b = e.target.closest('[data-id]'); if (b) open(rows.find(x => String(x.id) === b.dataset.id)); });
};

/* ---------- Categories: grouped by type, this month vs plan ---------- */
const ring = (pct, cls, emoji) => { const C = 2 * Math.PI * 17, p = Math.max(0, Math.min(1, pct)); return '<span class="pss-ring ' + cls + '"><svg viewBox="0 0 42 42"><circle class="bg" cx="21" cy="21" r="17"/>' + (p > 0 ? '<circle class="fg" cx="21" cy="21" r="17" stroke-dasharray="' + (p * C).toFixed(1) + ' ' + C.toFixed(1) + '"/>' : '') + '</svg><span class="e">' + emoji + '</span></span>'; };
S.categories = async el => {
  const [{ rows }, led] = await settled([App.api.get('/api/setup/categories'), App.api.get('/api/ledger?' + App.qs(monthRange()))]);
  const got = {}; ((led && led.entries) || []).forEach(e => { if (e.status === 'done' && e.category_id) got[e.category_id] = (got[e.category_id] || 0) + e.amount; });
  const mon = App.month(thisMonth());
  const exp = rows.filter(c => c.type === 'expense' && c.active !== 0), planTot = exp.reduce((s, c) => s + (c.budget || 0), 0), spentTot = exp.reduce((s, c) => s + (got[c.id] || 0), 0);
  const catRow = c => {
    const a = got[c.id] || 0, b = c.budget || 0, isIn = c.type === 'income', overP = b > 0 && a > b && !isIn;
    const cls = overP ? 'over' : isIn && b && a >= b ? 'good' : '';
    const left = b ? (isIn ? (a >= b ? 'all in' : kfmt(b - a) + ' to come') : overP ? kfmt(a - b) + ' over' : kfmt(b - a) + ' left') : '';
    return '<button type="button" class="ph-row pss-catrow' + (c.active === 0 ? ' off' : '') + '" data-id="' + c.id + '">' + ring(b ? a / b : 0, cls, App.iconFor(c.name, c.type)) +
      '<span class="nm"><b>' + esc(c.name) + '</b>' + (b ? '<div class="pss-cbar ' + cls + '"><i style="width:' + Math.min(100, a / b * 100).toFixed(1) + '%"></i></div>' : '<span>' + (a ? ({ income: 'Received', savings: 'Put in', loan: 'Paid', transfer: 'Moved' }[c.type] || 'Spent') + ' this month' : 'No budget') + '</span>') + '</span>' +
      '<span class="am"><span class="amt ' + (overP ? 'over' : '') + '">' + kfmt(a) + (b ? ' <span style="color:var(--muted);font-weight:600">/ ' + kfmt(b, false) + '</span>' : '') + '</span>' + (left ? '<small class="' + (overP ? 'neg' : cls === 'good' ? 'pos' : '') + '">' + left + '</small>' : '') + '</span></button>';
  };
  const chip = c => '<button type="button" class="pchip" data-id="' + c.id + '"><span class="e">' + App.iconFor(c.name, c.type) + '</span><span>' + esc(c.name) + '</span></button>';
  const groups = TYPES.filter(([t]) => !qp('su') || t === 'expense').map(([t, l]) => {
    const all = rows.filter(c => c.type === t), act = all.filter(c => c.active !== 0), hid = all.filter(c => c.active === 0);
    if (!all.length && t !== 'expense') return '';
    const tracked = act.filter(c => c.budget > 0 || got[c.id]), rest = act.filter(c => !(c.budget > 0 || got[c.id]));
    return '<section>' + cap(esc(TYPE_GROUP[t] || l) + ' · ' + act.length) +
      '<div class="ph-card">' + (tracked.length ? '<div class="ph-list">' + tracked.map(catRow).join('') + '</div>' : '') +
      '<div class="pss-chipbox"' + (tracked.length ? '' : ' style="padding-top:2px"') + '>' + (rest.length ? '<div class="cap">' + (tracked.length ? 'No budget and nothing this month' : 'Tap one to change it') + '</div>' : '') +
      '<div class="ph-wrap">' + rest.map(chip).join('') + '<button type="button" class="pchip ghost" data-newcat="' + t + '">+ New</button></div>' +
      (t === 'expense' ? (() => { const have = new Set(all.map(c => c.name.toLowerCase())), sug = SUGGEST.expense.filter(n => !have.has(n.toLowerCase()));
        return sug.length ? '<div class="cap" style="margin-top:10px">Common ones: tap to add</div><div class="ph-wrap">' + sug.map(n => '<button type="button" class="pchip sug" data-sugcat="' + esc(n) + '"><span class="e">' + App.iconFor(n, 'expense') + '</span><span>' + esc(n) + '</span></button>').join('') + '</div>' : ''; })() : '') +
      '</div></div>' +
      hiddenBox(hid.map(catRow), 'category') + '</section>';
  }).join('');
  el.innerHTML = top('Categories', '#/account', plusBtn('a category')) +
    (planTot || spentTot ? '<section class="ph-hero"><div class="lbl"><span>Spending in ' + esc(mon) + ' vs budget</span></div><div class="big">' + App.inr(spentTot) + '<small>of ' + App.money(planTot) + '</small></div>' +
      '<div class="ph-bar" style="background:rgba(255,255,255,.2)"><i style="width:' + (planTot ? Math.min(100, spentTot / planTot * 100) : 0).toFixed(1) + '%;background:#fff"></i></div>' +
      '<div class="note" style="margin:0">' + (planTot ? (spentTot > planTot ? App.inr(spentTot - planTot) + ' over the monthly budget' : App.inr(planTot - spentTot) + ' left in the monthly budget') : 'No monthly budgets set yet') + '</div></section>' : '') +
    groups + '<p class="hint" style="text-align:center">Categories also get made when you type a new one while adding an entry. "Monthly budget" feeds Cash flow.</p>';
  const open = (c, type) => openSetup({ table: 'categories', what: 'category', row: c, fields: F.categories(), name: x => x.name, defaults: () => ({ type: type || 'expense' }), delMessage: (c ? c.name : '') + ' is removed. ' + inUseMsg });
  el.addEventListener('click', e => {
    if (e.target.closest('[data-new]')) return open(null);
    const n = e.target.closest('[data-newcat]'); if (n) return open(null, n.dataset.newcat);
    const sg = e.target.closest('[data-sugcat]');
    if (sg) { sg.disabled = true; App.ensureCategory(sg.dataset.sugcat, 'expense').then(id => { const c = (App.opt.categories || []).find(x => x.id === id); App.refresh(); if (c) open(c); }).catch(App.fail); return; }
    const b = e.target.closest('[data-id]'); if (b) open(rows.find(x => String(x.id) === b.dataset.id));
  });
};

/* ---------- Loans: list, then a detail screen ---------- */
/* Borrowed money (#20): its own form; saved as a loan of kind 'family' with no rate, tenure or EMI */
const openBorrow = (L, o) => openSetup({ table: 'loans', what: 'borrowed money', title: L ? 'Money from ' + L.name : 'Borrowed money', row: L, fields: F.borrow(), name: x => 'the money from ' + x.name,
  params: { kind: 'family', rate: 0, tenure_months: 0 },
  defaults: () => ({ lender: 'family', start_date: App.today(), give_back: 'whenever', emi_day: 1, given_before: 0, borrower_id: (App.me() || {}).id || null }),
  delMessage: (L ? 'The money from ' + L.name : 'This') + ' is removed. If you have already given some back, it is hidden instead.',
  after: (row, isNew) => { if (o && o.after) o.after(row, isNew); return isNew ? 'Added under Friends and family' : 'Saved'; },
  afterDel: m => { if (m === 'Deleted' && /[?&]s=loan&/.test(location.hash + '&')) replaceTo('#/loans'); } });
App.openBorrow = openBorrow;
const openLoan = (L, o) => (L && L.kind === 'family' ? openBorrow(L, o) : openSetup({ table: 'loans', what: 'loan', row: L, fields: F.loans(), name: x => x.name,
  defaults: () => ({ kind: 'home', start_date: App.today(), emi_day: 5, emi_amount: 0, disbursal: 'full', prepay_plan: 'none', repay: 'emi' }),
  delMessage: (L ? L.name : 'This loan') + ' is removed with its stages and rate changes. If payments were already entered for it, it is hidden instead.',
  after: (row, isNew) => { if (isNew && !(o && o.stay)) setTimeout(() => { location.hash = href('loan', row.id); }, 0); return isNew ? 'Loan added' : 'Saved'; },
  afterDel: m => { if (m === 'Deleted' && /[?&]s=loan&/.test(location.hash + '&')) replaceTo('#/loans'); } }));
S.loans = async el => {
  const [d, st] = await settled([App.api.get('/api/loans'), App.api.get('/api/setup/loans')]);
  const rows = (st && st.rows) || [], info = {}; ((d && d.loans) || []).forEach(l => { info[l.id] = l; });
  const f = (d && d.family) || {};
  const r = L => { const x = info[L.id] || {}, s = String(x.status || ''); return row({ attrs: 'data-id="' + L.id + '"', ic: App.ico('bank'), hue: App.hue(L.name), title: L.name, off: L.active === 0,
    sub: (L.kind === 'family' ? ['Borrowed', App.label(L.lender || 'family'), 'no interest'] : [App.label(L.kind), L.lender, (x.rate_now || L.rate) ? (x.rate_now || L.rate) + '%' : '']).filter(Boolean).join(' · '),
    amt: App.money(x.outstanding || 0), small: x.next_due ? 'next ' + dshort(x.next_due.date) : esc(LSTATUS[s] || App.label(s)), smallCls: x.missed ? 'neg' : '' }); };
  const act = rows.filter(L => L.active !== 0), hid = rows.filter(L => L.active === 0);
  el.innerHTML = top('Loans', HUB, plusBtn('a loan')) +
    (act.length ? '<div class="ph-sum"><div><div class="k">Still to repay</div><div class="v">' + App.money(f.outstanding || 0) + '</div></div><div><div class="k">Monthly</div><div class="v">' + App.money(f.monthly || 0) + '</div></div><div><div class="k">Debt-free</div><div class="v">' + esc(f.debt_free ? App.month(f.debt_free) : '—') + '</div></div></div>' +
      listCard(act.map(r)) : '<div class="ph-card ph-empty">No loans yet. Tap + to add your home, car or personal loan. Payments are entered as type Loan.</div>') +
    hiddenBox(hid.map(r), 'loan');
  el.addEventListener('click', e => { if (e.target.closest('[data-new]')) return openLoan(null, { stay: !!qp('su') }); const b = e.target.closest('[data-id]'); if (b) location.hash = href('loan', b.dataset.id); });
};
const kindOf = (r, io, bullet) => (r.kind === 'pre_emi' && !r.plan_payment && r.released ? 'Release' : r.kind === 'emi' ? (bullet ? 'Principal + interest' : 'EMI')
  : io ? (r.plan_payment > (r.interest || 0) + 0.5 ? 'Payment' : 'Interest') : 'Pre-EMI');
/* a row added offline has a temporary id until it syncs: follow it to its real id (and fix the address) */
const realId = (table, s, id) => {
  const r = App.sync && App.sync.realId ? App.sync.realId(table, id) : id;
  if (String(r) !== String(id)) { try { history.replaceState(null, '', href(s, r)); trail[trail.length - 1] = location.hash; } catch (e) { /* ignore */ } }
  return r;
};
/* money borrowed from family or friends (#20): what is still owed, the plan, Pay back, and what was given back when */
const borrowPage = (el, L, s, sched) => {
  const owed = s.outstanding || 0, given = s.given_back || 0, pct = L.principal > 0 ? Math.min(100, Math.max(0, given / L.principal * 100)) : 0;
  const [pk, pv] = s.give_back === 'monthly' ? ['Each month', App.inr(L.pay_monthly || 0)] : L.back_by ? [s.give_back === 'by_date' ? 'Back by' : 'Hope by', App.month(L.back_by)] : ['Plan', 'Whenever'];
  const back = sched.filter(r => (r.paid || 0) + (r.prepaid || 0) > 0.5).reverse();
  el.innerHTML = top('From ' + L.name, '#/loans', editBtn) +
    '<section class="ph-hero"><div class="lbl"><span>' + (owed > 0.5 ? 'Still to give back' : 'All given back') + '</span><span>No interest' + (L.active === 0 ? ' · hidden' : '') + '</span></div>' +
      '<div class="big">' + App.money(owed) + '</div>' +
      '<div class="note">' + esc([App.label(L.lender || 'family'), L.borrower_id ? 'borrowed by ' + personName(L.borrower_id) : '', 'on ' + App.date(L.start_date), L.account_id ? 'came into ' + App.nameOf('accounts', L.account_id) : ''].filter(Boolean).join(' · ')) + (s.missed ? ' · ' + s.missed + ' missed' : '') + '</div>' +
      '<div class="trio"><div>Borrowed<b>' + App.money(L.principal || 0) + '</b></div><div>Given back<b>' + App.money(given) + '</b></div><div>' + pk + '<b>' + esc(pv) + '</b></div></div></section>' +
    '<div class="ph-card"><div class="ph-bar fam"><i style="width:' + pct.toFixed(1) + '%"></i></div><div class="ph-foot"><span>' + Math.round(pct) + '% given back' + (s.next_due ? ' · next ' + App.inr(s.next_due.amount) + ' by ' + esc(dshort(s.next_due.date)) : '') + '</span></div>' +
      (owed > 0.5 && L.active !== 0 ? '<button type="button" class="btn primary" data-payback style="width:100%;margin-top:12px;justify-content:center">Pay back</button>' : '') +
      (L.note ? '<p class="pss-note">' + esc(L.note) + '</p>' : '') + '</div>' +
    '<section>' + cap('Given back') + (back.length ? listCard(back.map(r => row({ ic: App.ico('check'), hue: 'var(--good)', title: App.inr((r.paid || 0) + (r.prepaid || 0)), sub: App.month(r.month), amt: '' }))) +
      (L.given_before ? '<p class="hint" style="margin:6px 2px 0">Plus ' + App.inr(L.given_before) + ' given back before RuPeace.</p>' : '')
      : '<div class="ph-card ph-empty" style="padding:18px 10px">' + (L.given_before ? App.inr(L.given_before) + ' given back before RuPeace; nothing since.' : 'Nothing given back yet. Tap Pay back when you give some.') + '</div>') + '</section>';
  el.addEventListener('click', e => {
    if (e.target.closest('[data-edit]')) return openBorrow(L);
    if (e.target.closest('[data-payback]')) return App.quickAdd({ preset: { type: 'loan', loan_id: L.id } });
  });
};
S.loan = async (el, id) => {
  id = realId('loans', 'loan', id);
  const [st, sch, stages, rates] = await settled([App.api.get('/api/setup/loans'), App.api.get('/api/loans/' + id + '/schedule'),
    App.api.get('/api/setup/loan_stages?' + App.qs({ loan_id: id })), App.api.get('/api/setup/loan_rates?' + App.qs({ loan_id: id }))]);
  const L = ((st && st.rows) || []).find(x => String(x.id) === String(id));
  if (!L) { el.innerHTML = top('Loan', '#/loans') + '<div class="ph-card ph-empty">This loan is not there any more.</div>'; return; }
  const s = (sch && sch.summary) || {}, sched = (sch && sch.rows) || [], stg = (stages && stages.rows) || [], rts = (rates && rates.rows) || [];
  if (L.kind === 'family') return borrowPage(el, L, s, sched);
  const nd = s.next_due, now = thisMonth();
  const stgSum = stg.reduce((a, r) => a + (Number(r.amount) || 0), 0), diff = Math.round((L.principal || 0) - stgSum);
  /* payment timeline grouped by year (this year open) */
  const years = []; sched.forEach(r => { const y = r.month.slice(0, 4); const g = years[years.length - 1]; if (g && g.y === y) g.rows.push(r); else years.push({ y, rows: [r] }); });
  const tl = r => {
    const mo = Number(r.month.slice(5, 7)), k = kindOf(r, s.repay !== 'emi', s.repay === 'bullet'), amt = r.plan_payment || r.due || 0;
    const title = k === 'Release' ? 'Release ' + App.money(r.released) : (amt ? k + ' ' + App.inr(amt) : k + ' · nothing due') + (r.plan_prepay ? ' + ' + App.money(r.plan_prepay) + ' prepay' : '');
    const sub = [r.paid ? 'Paid ' + App.inr(r.paid) : /^(missed|short|due|overdue)$/.test(r.status || '') ? 'Nothing paid yet' : '', r.prepaid ? 'prepaid ' + App.money(r.prepaid) : '', r.released && k !== 'Release' ? 'release ' + App.money(r.released) + (r.released_actual ? '' : ' planned') : '', r.interest ? 'interest ' + App.inr(r.interest) : '', Number(r.rate).toFixed(2) + '%'].filter(Boolean).join(' · ');
    const stt = r.status || '', [tt, tc] = ST[stt] || [stt, ''];
    const balv = r.actual_balance != null ? r.actual_balance : r.plan_balance;
    return '<div class="ph-row' + (r.current ? ' cur' : '') + '"><span class="ic pss-mo" style="--h:var(--accent)">' + App.MN[mo - 1] + '</span><span class="nm"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></span>' +
      '<span class="am"><span class="amt" style="font-size:14px">' + App.money(balv) + '</span>' + (stt ? tagOf(tt, tc) : '<small>owed</small>') + '</span></div>';
  };
  const yearBox = g => {
    const paid = g.rows.reduce((a, r) => a + (r.past || r.current ? r.paid + (r.prepaid || 0) : 0), 0), plan = g.rows.reduce((a, r) => a + (r.plan_payment || 0) + (r.plan_prepay || 0), 0);
    const open = g.y === now.slice(0, 4);
    return '<details class="pss-yr"' + (open ? ' open' : '') + '><summary><span>' + g.y + '<small>' + (g.y < now.slice(0, 4) ? 'paid ' + App.money(paid) : g.y === now.slice(0, 4) ? 'paid ' + App.money(paid) + ' of ' + App.money(plan) : 'plan ' + App.money(plan)) + '</small></span><span class="chev">›</span></summary>' +
      '<div class="ph-list">' + g.rows.map(tl).join('') + '</div></details>';
  };
  const stRow = r => row({ attrs: 'data-stage="' + r.id + '"', ic: r.released_date ? App.ico('check') : App.ico('crane'), hue: r.released_date ? 'var(--good)' : 'var(--accent)', title: r.label || 'Stage', sub: 'Due ' + App.date(r.due_date) + (r.released_date ? ' · released ' + App.date(r.released_date) : ''), amt: App.money(r.amount), tag: r.released_date ? tagOf('Released', 'good') : tagOf('Not yet', '') });
  const rtRow = r => row({ attrs: 'data-rate="' + r.id + '"', ic: App.ico('percent'), hue: 'var(--accent)', title: Number(r.rate).toFixed(2) + '% a year', sub: 'From ' + App.date(r.from_date) + (r.effect === 'emi' ? ' · new EMI' : '') + (r.note ? ' · ' + r.note : ''), amt: '' });
  el.innerHTML = top(L.name, '#/loans', editBtn) +
    '<section class="ph-hero"><div class="lbl"><span>' + (s.released ? 'Still to repay' : 'Nothing released yet') + '</span><span>' + esc(LSTATUS[s.status] || App.label(s.status || '')) + (L.active === 0 ? ' · hidden' : '') + '</span></div>' +
      '<div class="big">' + App.money(s.outstanding || 0) + '</div>' +
      '<div class="note">' + esc([App.label(L.kind), L.lender, personName(L.borrower_id)].filter(Boolean).join(' · ')) + (s.missed ? ' · ' + s.missed + ' missed' : '') + '</div>' +
      '<div class="trio"><div>' + (nd && nd.kind === 'pre_emi' ? (s.repay !== 'emi' ? 'Next payment' : 'Next pre-EMI') : s.repay === 'bullet' ? 'Principal + interest' : 'Next EMI') + '<b>' + (nd ? App.inr(Math.round(nd.amount)) : '—') + '</b>' + (nd ? '<span style="font-size:11px">' + esc(dshort(nd.date)) + '</span>' : '') + '</div>' +
      '<div>Loan-free<b>' + esc(s.loan_free ? App.month(s.loan_free) : s.repay !== 'emi' ? 'Not yet' : '—') + '</b></div><div>Rate now<b>' + (s.rate_now != null ? Number(s.rate_now).toFixed(2) + '%' : '—') + '</b></div></div></section>' +
    '<div class="ph-card"><div class="pss-facts ph-kv">' +
      '<div><div class="k">' + (s.repay === 'bullet' ? (s.pay_monthly ? 'You pay a month' : 'Interest a month') : s.repay === 'interest' && !s.emi_start ? 'Interest a month' : 'EMI') + '</div><div class="v">' + App.inr(s.repay === 'bullet' && s.pay_monthly ? s.pay_monthly : s.emi || 0) + '</div></div>' +
      '<div><div class="k">' + (s.repay === 'bullet' ? 'First payment' : 'From') + '</div><div class="v">' + esc(s.repay === 'bullet' ? App.month(s.first_due) : s.emi_start ? App.month(s.emi_start) : '—') + '</div></div>' +
      '<div><div class="k">Released</div><div class="v">' + App.money(s.released || 0) + '</div></div>' +
      '<div><div class="k">Of</div><div class="v">' + App.money(L.principal || 0) + '</div></div>' +
      '<div><div class="k">Interest on plan</div><div class="v">' + App.money(s.interest_plan || 0) + '</div></div>' +
      '<div><div class="k">Planned loan-free</div><div class="v">' + esc(s.loan_free_plan ? App.month(s.loan_free_plan) : '—') + '</div></div></div>' +
      (s.released > 0 ? '<div class="ph-bar"><i style="width:' + Math.min(100, Math.max(0, (s.principal_paid || 0) / s.released * 100)).toFixed(1) + '%"></i></div><div class="ph-foot"><span>' + Math.round((s.principal_paid || 0) / s.released * 100) + '% of what was released is repaid</span></div>' : '') +
      '<p class="pss-note">' + [s.repay === 'bullet' ? 'interest only; the principal left is paid in ' + App.month(s.bullet_end || s.interest_until) + (s.pay_monthly ? ' · you pay ' + App.inr(s.pay_monthly) + ' a month, the rest above the interest brings the principal down' : '')
        : s.repay === 'interest' ? (s.interest_until ? 'interest only until ' + App.month(s.interest_until) + ', then the full EMI' : 'interest only: the amount owed stays the same until you prepay') + (s.pay_monthly ? ' · you pay ' + App.inr(s.pay_monthly) + ' a month' : '') : '',
        s.repay === 'bullet' || (s.repay === 'interest' && !s.interest_until) ? '' : s.emi_calculated ? 'EMI worked out from the amount, rate and tenure' : 'EMI as you set it',
        s.prepay_plan && s.prepay_plan !== 'none' && s.prepay_amount ? 'planned prepayments save <b>' + App.lakh(s.interest_saved_by_plan || 0) + '</b> interest (without them: ' + esc(s.loan_free_no_prepay ? App.month(s.loan_free_no_prepay) : '—') + ')' : '',
        s.track_from ? 'tracked from ' + App.date(s.track_from) + ' (' + App.lakh(s.track_balance || 0) + ' owed then)' : ''].filter(Boolean).join(' · ').replace(/^./, c => c.toUpperCase()) + '.</p></div>' +
    (L.disbursal === 'stages' || stg.length ? '<section>' + cap('Release stages', '<button type="button" class="pss-pill" data-newstage>' + I.plus + 'Stage</button>') +
      (!stg.length ? '<div class="ph-card ph-empty">No stages yet. Add each payment the bank makes to the builder.</div>'
        : stg.length <= 4 ? listCard(stg.map(stRow))
        : '<details class="pss-hid pss-stg"><summary>' + plural(stg.length, 'stage') + ' · ' + stg.filter(r => r.released_date).length + ' released · next ' +
          esc((stg.find(r => !r.released_date) || {}).label || '—') + '</summary>' + listCard(stg.map(stRow)) + '</details>') +
      '<p class="hint" style="margin:6px 2px 0">Stages add up to <b>' + App.inr(stgSum) + '</b> of ' + App.inr(L.principal) + (diff ? ' · <span style="color:var(--bad)">' + (diff > 0 ? App.inr(diff) + ' not in any stage' : App.inr(-diff) + ' more than the loan') + '</span>' : ' ✓') + '</p></section>' : '') +
    '<section>' + cap('Rate changes', '<button type="button" class="pss-pill" data-newrate>' + I.plus + 'Rate</button>') +
      (rts.length ? listCard(rts.map(rtRow)) : '<div class="ph-card ph-empty" style="padding:18px 10px">No rate changes. Add one when the bank changes the rate.</div>') + '</section>' +
    '<section>' + cap('Payment timeline', '<span style="font-weight:500">' + plural(sched.length, 'month') + '</span>') +
      (years.length ? '<div class="ph-card" style="padding-top:2px;padding-bottom:2px">' + years.map(yearBox).join('') + '</div>' : '<div class="ph-card ph-empty">No months to show yet.</div>') +
      '<p class="hint" style="margin:6px 2px 0">Balances are real up to this month, then projected from today.</p></section>';
  const openStage = r => openSetup({ table: 'loan_stages', what: 'stage', row: r, fields: F.stages(), params: { loan_id: L.id }, defaults: () => ({ due_date: App.today() }), delMessage: 'This release stage is removed.', name: x => x.label || 'this stage' });
  const openRate = r => openSetup({ table: 'loan_rates', what: 'rate change', row: r && !r.effect ? Object.assign({}, r, { effect: 'months' }) : r, fields: F.rates(), params: { loan_id: L.id }, defaults: () => ({ from_date: App.today(), effect: 'months' }), delMessage: 'This rate change is removed.' });
  el.addEventListener('click', e => {
    if (e.target.closest('[data-edit]')) return openLoan(L);
    if (e.target.closest('[data-newstage]')) return openStage(null);
    if (e.target.closest('[data-newrate]')) return openRate(null);
    const a = e.target.closest('[data-stage]'); if (a) return openStage(stg.find(x => String(x.id) === a.dataset.stage));
    const b = e.target.closest('[data-rate]'); if (b) return openRate(rts.find(x => String(x.id) === b.dataset.rate));
  });
};

/* ---------- Savings places: list, then a detail screen ---------- */
const openPlace = (p, o) => openSetup({ table: 'savings_places', what: 'savings place', row: p, fields: F.places(), name: x => x.name,
  defaults: () => ({ kind: 'mutual_fund', opening_date: App.today() }),
  delMessage: (p ? p.name : 'This place') + ' is removed with its value updates. If savings entries already use it, it is hidden instead.',
  after: (row, isNew) => { if (isNew && !(o && o.stay)) setTimeout(() => { location.hash = href('place', row.id); }, 0); return isNew ? 'Savings place added' : 'Saved'; },
  afterDel: m => { if (m === 'Deleted' && /[?&]s=place&/.test(location.hash + '&')) replaceTo('#/savings'); } });
S.savings = async el => {
  const [d, st] = await settled([App.api.get('/api/savings'), App.api.get('/api/setup/savings_places')]);
  const rows = (st && st.rows) || [], info = {}; ((d && d.places) || []).forEach(p => { info[p.id] = p; });
  const T = (d && d.totals) || {};
  const r = p => { const x = info[p.id] || {}; return row({ attrs: 'data-id="' + p.id + '"', ic: SAV_ICON[p.kind] || App.ico('piggy'), hue: App.hue(p.name), title: p.name, off: p.active === 0,
    sub: [savKindLabel(p.kind), personName(p.owner_id), p.provider].filter(Boolean).join(' · '), amt: App.money(x.value_now || 0),
    small: x.gain ? (x.gain > 0 ? '+' : '') + App.money(x.gain) : p.monthly_target ? App.money(p.monthly_target) + '/mo' : '', smallCls: x.gain > 0 ? 'pos' : x.gain < 0 ? 'neg' : '' }); };
  const act = rows.filter(p => p.active !== 0), hid = rows.filter(p => p.active === 0);
  el.innerHTML = top('Savings places', HUB, plusBtn('a savings place')) +
    (act.length ? '<div class="ph-sum"><div><div class="k">Worth now</div><div class="v">' + App.money(T.value_now || 0) + '</div></div><div><div class="k">Put in</div><div class="v">' + App.money(T.put_in_total || 0) + '</div></div><div><div class="k">Target / mo</div><div class="v">' + App.money(T.monthly_target || 0) + '</div></div></div>' +
      listCard(act.map(r)) : '<div class="ph-card ph-empty">No savings places yet. Tap + to add your mutual funds, PPF, EPF, NPS, FDs and so on.</div>') +
    hiddenBox(hid.map(r), 'place');
  el.addEventListener('click', e => { if (e.target.closest('[data-new]')) return openPlace(null, { stay: !!qp('su') }); const b = e.target.closest('[data-id]'); if (b) location.hash = href('place', b.dataset.id); });
};
S.place = async (el, id) => {
  id = realId('savings_places', 'place', id);
  const [st, det, vals] = await settled([App.api.get('/api/setup/savings_places'), App.api.get('/api/savings/' + id), App.api.get('/api/setup/savings_values?' + App.qs({ place_id: id }))]);
  const P = ((st && st.rows) || []).find(x => String(x.id) === String(id));
  if (!P) { el.innerHTML = top('Savings place', '#/savings') + '<div class="ph-card ph-empty">This savings place is not there any more.</div>'; return; }
  const x = (det && det.place) || {}, hist = (det && det.rows) || [], vs = (vals && vals.rows) || [];
  const tgt = x.monthly_target > 0, pct = tgt ? Math.min(100, x.this_month / x.monthly_target * 100) : 0;
  const vRow = r => row({ attrs: 'data-val="' + r.id + '"', ic: App.ico('chart'), hue: 'var(--accent)', title: 'Worth ' + App.inr(r.value), sub: App.date(r.date) + (r.note ? ' · ' + r.note : '') });
  const groups = []; hist.forEach(h => { const y = String(h.date || '').slice(0, 4); const g = groups[groups.length - 1]; if (g && g.y === y) g.rows.push(h); else groups.push({ y, rows: [h] }); });
  const hRow = h => '<div class="ph-row" style="cursor:default"><span class="ic" style="--h:' + (h.value != null ? 'var(--accent)' : 'var(--good)') + '">' + (h.value != null ? App.ico('chart') : h.added ? App.ico('plus') : '•') + '</span>' +
    '<span class="nm"><b>' + esc(h.what || '') + (h.added ? ' ' + App.inr(h.added) : h.value != null ? ' · ' + App.inr(h.value) : '') + '</b><span>' + esc([App.date(h.date), h.detail, h.by].filter(Boolean).join(' · ')) + '</span></span>' +
    '<span class="am"><span class="amt" style="font-size:14px">' + App.money(h.worth != null ? h.worth : 0) + '</span><small>' + (h.status === 'pending' ? 'to confirm' : 'worth then') + '</small></span></div>';
  el.innerHTML = top(P.name, '#/savings', editBtn) +
    '<section class="ph-hero"><div class="lbl"><span>Worth now</span><span>' + esc(savKindLabel(P.kind)) + (P.active === 0 ? ' · hidden' : '') + '</span></div><div class="big">' + App.money(x.value_now || 0) + '</div>' +
      '<div class="note">' + (x.value_as_of ? 'Value checked ' + esc(App.date(x.value_as_of)) + ', plus money added after it' : 'No value update yet, so it shows what was put in') + '</div>' +
      '<div class="trio"><div>Put in<b>' + App.money(x.put_in_total || 0) + '</b></div><div>Gain<b>' + (x.gain ? (x.gain > 0 ? '+' : '') + App.money(x.gain) : '—') + '</b></div><div>This month<b>' + App.money(x.this_month || 0) + '</b></div></div></section>' +
    (tgt ? '<div class="ph-card"><div class="hd"><div><h3>Monthly target</h3><small>' + App.inr(x.this_month) + ' of ' + App.inr(x.monthly_target) + ' this month</small></div>' + tagOf(x.target_met ? 'Target met' : 'Below target', x.target_met ? 'good' : 'warn') + '</div><div class="ph-bar' + (x.target_met ? ' good' : '') + '" style="margin-top:0"><i style="width:' + pct.toFixed(1) + '%"></i></div></div>' : '') +
    '<div class="ph-card"><div class="pss-facts ph-kv"><div><div class="k">Owner</div><div class="v">' + esc(personName(P.owner_id) || '—') + '</div></div><div><div class="k">Provider</div><div class="v">' + esc(P.provider || '—') + '</div></div>' +
      '<div><div class="k">Opening value</div><div class="v">' + App.money(P.opening_value || 0) + '</div></div><div><div class="k">Matures</div><div class="v">' + esc(P.maturity_date ? App.date(P.maturity_date) : '—') + '</div></div></div></div>' +
    '<section>' + cap('Value updates', '<button type="button" class="pss-pill" data-newval>' + I.plus + 'Value</button>') +
      (vs.length ? listCard(vs.map(vRow)) : '<div class="ph-card ph-empty" style="padding:18px 10px">No value updates yet. Add one whenever you check a statement.</div>') + '</section>' +
    '<section>' + cap('History') + (hist.length ? '<div class="ph-card ph-list">' + groups.map(g => '<div class="ph-day"><span>' + esc(g.y) + '</span><span></span></div>' + g.rows.map(hRow).join('')).join('') + '</div>' : '<div class="ph-card ph-empty">Nothing put in yet. Savings entries in the ledger that pick this place show up here.</div>') + '</section>';
  const openVal = r => openSetup({ table: 'savings_values', what: 'value update', row: r, fields: F.values(), params: { place_id: P.id }, defaults: () => ({ date: App.today() }), delMessage: 'This value update is removed.' });
  el.addEventListener('click', e => {
    if (e.target.closest('[data-edit]')) return openPlace(P);
    if (e.target.closest('[data-newval]')) return openVal(null);
    const b = e.target.closest('[data-val]'); if (b) openVal(vs.find(v => String(v.id) === b.dataset.val));
  });
};

/* ---------- Recurring ---------- */
const openRecurring = (x, preset, o = {}) => openSetup({ table: 'recurring', what: preset && preset.type === 'income' ? 'income' : preset && preset.type === 'expense' ? 'bill' : 'recurring entry', row: x, fields: F.recurring(), name: y => y.name,
  title: o.title, head: o.note ? () => o.note : null,   // o: from a bank message (an autopay set up): its own title, a note on top, onSaved
  defaults: () => Object.assign({ type: 'expense', frequency: 'monthly', day: 1, start_month: thisMonth(), method: 'UPI', person_id: (App.me() || {}).id || null },
    preset && preset.type === 'income' ? { method: 'Bank transfer' } : {}, preset || {}),
  delMessage: (x ? x.name : '') + ' stops coming back. Entries already in Activity stay as they are.',
  after: async saved => { const s = await App.api.post('/api/ledger/recurring/' + saved.id + '/sync', {}); if (o.onSaved) { try { o.onSaved(saved); } catch (e) { /* it is saved */ } }
    return s && (s.updated || s.removed) ? 'Saved · this month’s pending row ' + (s.removed ? 'removed' : 'updated') : 'Saved'; } });
S.recurring = async el => {
  const { rows } = await App.api.get('/api/setup/recurring');
  const fr = r => (FREQ.find(f => f[0] === r.frequency) || ['', 'Monthly'])[1];
  const r = x => { const nd = nextDue(x); return row({ attrs: 'data-id="' + x.id + '"', ic: App.iconFor(x.name || App.nameOf('categories', x.category_id), x.type), hue: App.hue(x.name), title: x.name, off: x.active === 0,
    sub: [fr(x) + (x.day ? ' · ' + App.dayRule.label(x.day).replace(/^on /, '') : ''), App.nameOf('categories', x.category_id), x.method, App.nameOf('accounts', x.account_id)].filter(Boolean).join(' · '),
    amt: (x.type === 'income' ? '+' : '') + App.inr(x.amount), amtCls: x.type === 'income' ? 'in' : x.type === 'savings' ? 'sav' : x.type === 'transfer' ? 'mv' : '',
    small: nd ? 'next ' + dshort(nd) : x.active === 0 ? '' : 'ended' }); };
  const only = qp('t');                                                // setup: income only, or what goes out (t=out)
  const fits = x => !only || (only === 'out' ? x.type !== 'income' : x.type === only);
  const act = rows.filter(x => x.active !== 0 && fits(x)), hid = rows.filter(x => x.active === 0 && fits(x));
  const monthly = act.filter(x => x.type !== 'income' && x.type !== 'transfer').reduce((s, x) => s + x.amount / (x.frequency === 'quarterly' ? 3 : x.frequency === 'yearly' ? 12 : 1), 0);
  el.innerHTML = top('Recurring', null, aheadRight(plusBtn('a recurring entry'))) +
    '<p class="pss-lead">Each one shows up in Activity on its day, under Dues, to confirm. Deleting it there skips it for that month only.</p>' +
    (act.length ? '<div class="ph-sum"><div><div class="k">Going out a month</div><div class="v">' + App.money(monthly) + '</div></div><div><div class="k">Set up</div><div class="v">' + act.length + '</div></div></div>' +
      TYPES.map(([t]) => { const g = act.filter(x => x.type === t); return g.length ? '<section>' + cap(esc(TYPE_GROUP[t])) + listCard(g.map(r)) + '</section>' : ''; }).join('')
      : '<div class="ph-card ph-empty">' + (only === 'income' ? 'No regular income yet.' : only ? 'No regular bills yet.' : 'Nothing recurring yet. Tap + to add your rent, EMIs, SIPs and subscriptions.') + '</div>') +
    hiddenBox(hid.map(r), 'row');
  const open = x => openRecurring(x, only ? { type: only === 'out' ? 'expense' : only } : null);
  el.addEventListener('click', e => { if (e.target.closest('[data-new]')) return open(null); const b = e.target.closest('[data-id]'); if (b) open(rows.find(x => String(x.id) === b.dataset.id)); });
};

/* ---------- Planned one-offs ---------- */
const openPlanned = x => openSetup({ table: 'planned_items', what: 'planned one-off', row: x, fields: F.planned(), name: () => 'this planned one-off',
  defaults: () => ({ type: 'expense', month: thisMonth() }), delMessage: 'It is removed from Cash flow.' });
S.oneoffs = async el => { location.replace('#/bombs'); };
S.oneoffsOld = async el => {
  const { rows } = await App.api.get('/api/setup/planned_items');
  const cur = thisMonth();
  const r = x => { const cat = App.nameOf('categories', x.category_id); return row({ attrs: 'data-id="' + x.id + '"', ic: App.iconFor(cat || x.description, x.type), hue: App.hue(cat || x.description), title: x.description || cat || typeLabel(x.type),
    sub: [x.description && cat ? cat : '', typeLabel(x.type), personName(x.person_id), x.note].filter(Boolean).join(' · '),
    amt: (x.type === 'income' ? '+' : '') + App.inr(x.amount), amtCls: x.type === 'income' ? 'in' : x.type === 'savings' ? 'sav' : '' }); };
  const byMonth = list => { const g = []; list.forEach(x => { const l = g[g.length - 1]; if (l && l.m === x.month) l.rows.push(x); else g.push({ m: x.month, rows: [x] }); }); return g; };
  const ahead = rows.filter(x => x.month >= cur), past = rows.filter(x => x.month < cur);
  const monthBlock = g => '<div class="ph-day"><span>' + esc(App.month(g.m)) + '</span><span>' + App.money(g.rows.reduce((s, x) => s + (x.type === 'income' ? 0 : x.amount), 0)) + ' out</span></div>' + g.rows.map(r).join('');
  el.innerHTML = top('Planned one-offs', null, aheadRight(plusBtn('a planned one-off'))) +
    '<p class="pss-lead">Big one-time amounts you expect in a month: a hospital bill, school admission, a bonus. Cash flow adds each one to its month.</p>' +
    (ahead.length ? '<div class="ph-card ph-list">' + byMonth(ahead).map(monthBlock).join('') + '</div>' : '<div class="ph-card ph-empty">Nothing planned ahead. Example: Feb 2027 · Expense · Medical · Delivery · ₹3,00,000.</div>') +
    (past.length ? '<details class="pss-hid"><summary>Earlier months · ' + plural(past.length, 'item') + '</summary><div class="ph-card ph-list">' + byMonth(past).map(monthBlock).join('') + '</div></details>' : '');
  const open = openPlanned;
  el.addEventListener('click', e => { if (e.target.closest('[data-new]')) return open(null); const b = e.target.closest('[data-id]'); if (b) open(rows.find(x => String(x.id) === b.dataset.id)); });
};

/* ---------- Events: a rough budget for a trip or a festival (spends are linked to it when added) ---------- */
const EVENT_FIELDS = () => [
  { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'Goa trip, Diwali, a wedding…' },
  { key: 'start_date', label: 'From', type: 'date', required: true, half: true },
  { key: 'end_date', label: 'Until', type: 'date', half: true, hint: 'Leave Until empty for a single day. While the dates are on, new spends are linked to it for you.' },
  { key: 'budget', label: 'Budget', type: 'money', required: true, hint: 'A rough amount is fine: you will see how much is spent against it.' },
  // p98: who it is for; its spends take that person as Paid for (Family leaves Paid for as it is)
  { key: 'for_id', label: 'For', type: 'chips', ref: true, options: v => [{ value: '', label: 'Family', emoji: App.ico('home') }].concat(peopleOf('for_id')(v)), hint: v => {
    const p = v.for_id ? (App.opt.people || []).find(x => String(x.id) === String(v.for_id)) : null, n = (v.name || '').trim() || 'it';
    return p ? 'Spends linked to ' + esc(n) + ' are for ' + esc(p.name) + '. Paid for switches to ' + esc(p.name) + ' on each one.' : 'Who the event is for. Family if it is for everyone; then Paid for is left as it is.';
  } },
  // p99: shared with others (names only): each spend on it is split, and only our part is spending
  { key: 'shared', label: 'Shared trip', type: 'custom', html: v => tripHtml(v), click: tripClick },
  { key: 'note', label: 'Note', type: 'text' },
];
const tripOf = v => { try { const x = JSON.parse(v.shared || ''); return x && typeof x === 'object' ? Object.assign({ us: 1, p: [], done: [] }, x) : { us: 1, p: [], done: [] }; } catch (e) { return { us: 1, p: [], done: [] }; } };
const tripHtml = v => {
  const t = tripOf(v), on = !!t.on, ev = { shared: JSON.stringify(Object.assign({}, t, { on: true })) };
  const st = (k, n) => '<span class="trip-st"><button type="button" data-cu="shared" data-ta="-" data-tk="' + k + '" aria-label="One share less">−</button><b>' + n + '</b><button type="button" data-cu="shared" data-ta="+" data-tk="' + k + '" aria-label="One share more">+</button></span>';
  const row = (k, nm, sub, n) => '<div class="trip-r">' + App.trip.face(ev, k, 'trip-fc') + '<button type="button" class="nm" ' + (k === 'us' ? 'disabled' : 'data-cu="shared" data-ta="ren" data-tk="' + k + '"') + '>' + esc(nm) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</button>' + st(k, n) + '</div>';
  return '<button type="button" class="pss-sw" data-cu="shared" data-ta="sw" role="switch" aria-checked="' + on + '"><span>Shared trip<small>' + (on ? 'Split with others on it' : 'Going with friends or relatives? Split the spends') + '</small></span><i></i></button>' +
    (on ? '<div class="trip-ppl">' + row('us', 'Us', 'Your family', Number(t.us) || 1) + t.p.map(p => row(p.k, p.n, '', Number(p.s) || 1)).join('') +
      '<button type="button" class="trip-add" data-cu="shared" data-ta="add">+ Add someone</button></div>' +
      '<div class="hint">Each spend is split by shares (a bigger family can have 2), and only your share counts as your spending. Names only: they need no app. Tap a name to change or remove it.</div>' : '');
};
const tripClick = async (b, v) => {
  const t = tripOf(v), a = b.dataset.ta, k = b.dataset.tk, put = () => { v.shared = JSON.stringify(t); };
  const ask = async (title, value) => { const r = await App.form({ title, fields: [{ name: 'name', label: 'Name', value: value || '', hint: value ? 'Clear the name to take them off the trip.' : 'A person or a whole family, e.g. Friend’s family' }], submit: value ? 'Save' : 'Add' }); return r ? String(r.name || '').trim() : null; };
  if (a === 'sw' && t.on && v.id && !(await App.confirm('Spends already split on it stay as they are (only your share counts). The Settle up card hides until you turn it on again.', { title: 'Stop sharing ' + ((v.name || '').trim() || 'this trip') + '?', okLabel: 'Stop sharing', cancelLabel: 'Keep it' }))) return;
  if (a === 'sw') { t.on = !t.on; if (t.on && !t.p.length) { const n = await ask('Who else is coming?'); if (n) t.p.push({ k: 'p' + Date.now().toString(36), n, s: 1 }); else t.on = false; } return put(); }
  if (a === 'add') { const n = await ask('Who else is coming?'); if (n) t.p.push({ k: 'p' + Date.now().toString(36), n, s: 1 }); return put(); }
  if (a === '+' || a === '-') {
    const d = a === '+' ? 1 : -1;
    if (k === 'us') t.us = Math.min(9, Math.max(1, (Number(t.us) || 1) + d)); else t.p.forEach(p => { if (p.k === k) p.s = Math.min(9, Math.max(1, (Number(p.s) || 1) + d)); });
    return put();
  }
  if (a === 'ren') {
    const p = t.p.find(x => x.k === k); if (!p) return;
    const n = await ask('Name', p.n); if (n === null) return;
    if (!n && v.id && await App.trip.uses(Object.assign({}, v, { shared: JSON.stringify(Object.assign({}, t, { on: true })) }), k).catch(() => false)) {
      await App.confirm(p.n + ' paid or shares spends on this trip, or has a settle-up. Change those spends first (or give their part to someone else), then take them off.', { title: p.n + ' is in this trip’s spends', okLabel: 'OK', cancelLabel: 'Close' });
      return;
    }
    if (n) p.n = n; else if (await App.confirm(p.n + ' comes off the trip. New spends are split without them.', { title: 'Take ' + p.n + ' off?', okLabel: 'Take off', danger: true })) t.p = t.p.filter(x => x.k !== k);
    if (!t.p.length) t.on = false;
    return put();
  }
};
/* p98: For changed on an event that already has spends: once, all of them or only new ones */
const evForSpends = async (ev, was) => {
  const now = Number(ev.for_id) || null; if (now === (Number(was) || null)) return '';
  let es; try { es = (await App.api.get('/api/ledger?' + App.qs({ from: App.addMonths(String(ev.start_date).slice(0, 7), -3) + '-01', to: ev.end_date && ev.end_date > App.today() ? ev.end_date : App.today() }))).entries || []; } catch (e) { return ''; }
  const mine = es.filter(e => e.event_id === ev.id && e.type === 'expense' && (Number(e.for_id) || null) !== now);
  if (!mine.length) return '';
  const who = now ? ((App.opt.people || []).find(p => p.id === now) || {}).name || 'them' : 'Family';
  const n = mine.length, all = n === 1 ? 'Yes, that one' : n === 2 ? 'Yes, both' : 'Yes, all ' + n;
  const ok = await App.confirm((n === 1 ? '1 spend is' : n + ' spends are') + ' already linked to ' + ev.name + '. Set Paid for to ' + who + ' on ' + (n === 1 ? 'it' : 'them') + ' too?',
    { title: ev.name + ' is now for ' + who, okLabel: all, cancelLabel: 'Only new ones' });
  if (!ok) return '';
  for (const e of mine) { try { await App.api.put('/api/ledger/' + e.id, { for_id: now }); } catch (x) { /* the rest still change */ } }
  if (App.refresh) App.refresh();
  return 'Saved · ' + n + ' spend' + (n === 1 ? '' : 's') + ' now for ' + who;
};
const openEvent = x => openSetup({ table: 'events', what: 'event', row: x, fields: EVENT_FIELDS(), name: r => r.name,
  defaults: () => ({}), delMessage: 'Its spends stay in Activity; they are just not linked to it any more.',   // no From for you: an event made today for March took its whole budget from this month
  after: async (saved, isNew) => {
    App.events = null;
    if (!isNew && saved && x && (saved.shared || '') !== (x.shared || '') && App.trip.of(saved)) {   // p99: people or shares changed: the split spends follow
      const tj = s => { try { const o = JSON.parse(s || '{}'); return JSON.stringify([o.us, (o.p || []).map(p => [p.k, p.s, p.n])]); } catch (e) { return ''; } };
      if (tj(saved.shared) !== tj(x.shared)) { try { await App.trip.resync(saved); } catch (e) { /* the spends keep their parts */ } }
    }
    if (!isNew && saved && x) { const m = await evForSpends(saved, x.for_id); if (m) return m; }   // p98: For changed: its spends too?
    const r = App.qaResume;                                           // came from the entry screen's "+ New event": back to it, linked
    if (isNew && r && saved && saved.id && App.quickAdd) { App.qaResume = null; setTimeout(() => App.quickAdd({ preset: Object.assign({}, r.preset, { event_id: saved.id }), amount: r.amount, desc: r.desc }), 350); }
  } });

/* ---------- Bombs: one exact amount on a date, money in (a bonus) or out (a delivery). On the day it waits on Home to
   be confirmed, and the amount can be changed then. Stored in planned_items (month + day). ---------- */
const BOMB_FIELDS = () => [
  { key: 'type', label: 'Money', type: 'chips', required: true, options: () => [{ value: 'expense', label: 'Going out' }, { value: 'income', label: 'Coming in' }], onPick: v => {
    const c = (App.opt.categories || []).find(x => x.id === v.category_id); if (c && c.type !== v.type) v.category_id = null;
  } },
  { key: 'description', label: 'What it is', type: 'text', required: true, placeholder: 'Bonus, delivery, stamp duty…' },
  { key: 'amount', label: 'Amount', type: 'money', required: true },
  { key: 'when', label: 'On', type: 'date', required: true },
  F.catField(),
  { key: 'person_id', label: v => (v.type === 'income' ? 'Got by' : 'Paid by'), type: 'chips', ref: true, options: byOf('person_id') },
  { key: 'note', label: 'Note', type: 'text' },
];
const openBomb = x => {
  const isNew = !x, isBomb = !x || x.type === 'income' || x.type === 'expense';
  const row = x ? Object.assign({}, x, { when: x.month + '-' + String(Math.max(1, x.day || 1)).padStart(2, '0') }) : null;
  const toRow = b => { const o = Object.assign({}, b); if (o.when) { o.month = o.when.slice(0, 7); o.day = Number(o.when.slice(8, 10)); } delete o.when; return o; };
  return editSheet({
    title: isNew ? 'New bomb' : 'Edit bomb', isNew, fields: isBomb ? BOMB_FIELDS() : F.planned(),
    values: isNew ? { type: 'expense', when: App.today() } : row,
    save: async b => { if (isNew) await setup.add('planned_items', toRow(b)); else await setup.put('planned_items', x.id, toRow(b)); App.bombs = null; return isNew ? 'Added' : 'Saved'; },
    del: isNew ? null : { title: 'Delete ' + (x.description || 'this bomb') + '?', message: 'It is taken out of the months ahead, and its row to confirm goes too.', run: async () => { const m = await setup.del('planned_items', x.id); App.bombs = null; return m; } },
  });
};

/* ---------- the + on the Loans, Savings and Cash flow tabs (core/phone.js) opens these ---------- */
const pickOne = (kind, key, label, empty) => ({ key, label, type: 'chips', ref: true, required: true, empty, options: v => pick(kind, v[key]).map(x => ({ value: x.id, label: x.name })) });
const onlyOne = kind => { const l = pick(kind); return l.length === 1 ? l[0].id : null; };
App.phAdd = {
  loan: o => openLoan(null, o),
  borrow: o => openBorrow(null, o),
  rate: id => openSetup({ table: 'loan_rates', what: 'rate change', fields: [pickOne('loans', 'loan_id', 'Loan', 'Add a loan first.')].concat(F.rates()),
    defaults: () => ({ from_date: App.today(), effect: 'months', loan_id: id || onlyOne('loans') }) }),
  place: o => openPlace(null, o),
  value: id => openSetup({ table: 'savings_values', what: 'value update', fields: [pickOne('savings', 'place_id', 'Savings place', 'Add a savings place first.')].concat(F.values()),
    defaults: () => ({ date: App.today(), place_id: id || onlyOne('savings') }) }),
  recurring: (preset, o) => openRecurring(null, preset || null, o),
  planned: x => openBomb(x || null),
  bomb: x => openBomb(x || null),
  event: x => openEvent(x || null),
};

/* ---------- PINs (Google version: only when the PINs settings tab exists) ---------- */
S.pins = async el => {
  if (!App.settingsTabs.find(t => t.id === 'pins')) { el.innerHTML = top('PINs', '#/account') + '<div class="ph-card ph-empty">PINs are only used in the Google version.</div>'; return; }
  const d = await App.api.get('/api/auth/pins');
  const people = d.people.filter(p => p.active !== 0 || p.has_pin);
  el.innerHTML = top('PINs', '#/account') +
    '<p class="pss-lead">Each person signs in on their phone with their own PIN (4 to 8 digits, all different). Forgot one? Use "First time here, or forgot your PIN?" on the sign-in screen with the setup code.</p>' +
    (people.length ? listCard(people.map(p => row({ attrs: 'data-id="' + p.id + '"', av: p.name, avId: p.id, title: p.name + (p.id === d.me ? ' (you)' : ''), sub: p.has_pin ? 'Tap to change the PIN' : 'Tap to set a PIN', tag: tagOf(p.has_pin ? 'PIN set' : 'No PIN', p.has_pin ? 'good' : '') })))
      : '<div class="ph-card ph-empty">Add people in Family first.</div>') +
    '<div class="pss-actions">' + (App.signOut ? '<button type="button" class="btn" data-signout>Sign out of this device</button>' : '') + '</div>';
  el.addEventListener('click', e => {
    if (e.target.closest('[data-signout]')) return App.signOut();
    const b = e.target.closest('[data-id]'); if (!b) return;
    const p = people.find(x => String(x.id) === b.dataset.id);
    editSheet({ title: (p.has_pin ? 'Change PIN · ' : 'Set PIN · ') + p.name, isNew: true,
      fields: [{ key: 'pin', label: 'New PIN', type: 'pin', required: true, autofocus: true, maxlength: 8, hint: '4 to 8 digits, different from everyone else’s.' }],
      save: async b2 => { if (!/^\d{4,8}$/.test(String(b2.pin))) throw new Error('A PIN is 4 to 8 digits'); await App.api.put('/api/auth/pins/' + p.id, { pin: String(b2.pin) }); return 'PIN saved for ' + p.name; },
      del: p.has_pin && p.id !== d.me ? { title: 'Remove ' + p.name + '’s PIN?', message: 'They are signed out on every device until a new PIN is set.', run: async () => { await App.api.del('/api/auth/pins/' + p.id); return 'PIN removed'; } } : null,
      delLabel: 'Remove' });
    const sv = document.querySelector('dialog.pss-sheet [data-save]'); if (sv) sv.textContent = 'Save PIN';
  });
};

/* ---------- Backup and move data ---------- */
/* save everything as one .json file (Downloads in the Android app); resolves the number of rows */
const saveBackup = async tag => {
  const data = await App.api.get('/api/export');
  const name = 'rupeace-' + (tag || 'backup') + '-' + App.today() + '.json', text = JSON.stringify(data, null, 1);
  if (!(window.RuPeaceAndroid && window.RuPeaceAndroid.saveText(name, text))) {   // the Android app saves through its own bridge
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  if (App.guide) App.guide.mark('backup');
  return Object.values(data.tables || {}).reduce((n, t) => n + (t ? t.length : 0), 0);
};
/* when a backup was made, in plain words */
const bkWhen = iso => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }); };
const bkKind = k => ({ daily: 'Automatic', 'before-reset': 'Before a reset', 'before-restore': 'Before a restore' }[k] || 'Saved by hand');
const bkAgo = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 2 ? 'just now' : m < 60 ? m + ' minutes ago' : m < 2880 ? Math.round(m / 60) + ' hours ago' : Math.round(m / 1440) + ' days ago'; };
/* a backup in Drive (falls back to a file in Downloads when Drive backups are not switched on yet) */
const backupNow = async kind => {
  try { const r = await App.api.post('/api/backups', { kind: kind || 'manual' }); if (App.guide) App.guide.mark('backup'); return { drive: true, backup: r.backup }; }
  catch (ex) { if (!/authorizeDrive|Drive/.test(ex.message)) throw ex; return { drive: false, rows: await saveBackup(kind === 'before-reset' ? 'before-reset' : 'backup') }; }
};
S.backup = async el => {
  // a member keeps no backups (google/client/drive.js): say where they are and who to ask, and offer nothing to press
  el.innerHTML = top('Backup and reset', '#/account') + '<div class="ph-card"><div class="bk-load"><span class="bk-spin"></span>Looking in Google Drive…</div></div>';
  let first = null, firstErr = null;
  try { first = await App.api.get('/api/backups'); } catch (ex) { firstErr = ex; }
  if (first && first.member) {
    el.innerHTML = top('Backup and reset', '#/account') +
      '<div class="ph-card bk-member"><div class="hd"><span class="ic" style="--h:#6a8fe0">' + App.ico('save') + '</span><div><h3>Kept by the family’s owner</h3>' +
        '<small>' + (first.owner ? esc(first.owner) + '’s phone' : 'The owner’s phone') + ' backs up the family every day, in their Google Drive. If something needs bringing back, ask them: they can restore it for everyone.</small></div></div></div>' +
      '<p class="pss-lead bk-note">Backups aren’t kept on members’ phones or in their Drive, so nobody who leaves the family takes a copy along.</p>';
    return;
  }
  el.innerHTML = top('Backup and reset', '#/account') +
    '<div class="ph-card"><div class="hd"><div><h3>Backups in Google Drive</h3><small>Made every day by themselves, and before a reset or a restore. The newest 30 are kept, in the "RuPeace backups" folder.</small></div></div>' +
      '<div data-bk class="bk-list"><div class="bk-load"><span class="bk-spin"></span>Looking in Google Drive…</div></div>' +
      '<div class="pss-actions"><button type="button" class="btn primary" data-bknow>Back up now</button></div></div>' +
    '<details class="pss-hid bk-files"><summary>Files on this phone</summary><div class="ph-card">' +
      '<p class="pss-lead" style="margin:0 0 10px">Save a copy as a file in Downloads, or load one from a file.</p>' +
      '<div class="pss-actions" style="margin-bottom:10px"><button type="button" class="btn" data-backup>Save a copy to Downloads</button></div>' +
      '<div class="pss-tab" data-move></div></div></details>' +
    '<div class="ph-card pss-danger"><div class="hd"><div><h3>Reset data</h3><small>A clean slate: erases everything, on Google and on every phone, including the family and every PIN. RuPeace then starts like a fresh install. A backup is saved to Google Drive first.</small></div></div>' +
      '<div class="pss-actions"><button type="button" class="btn danger" data-reset>Reset data…</button></div></div>';
  const host = el.querySelector('[data-bk]');
  let list = [];
  const draw = async () => {
    try {
      if (firstErr) { const ex = firstErr; firstErr = null; throw ex; }
      const d = first || await App.api.get('/api/backups');
      first = null;
      list = d.backups || [];
      host.innerHTML = (d.last ? '<p class="bk-last">Last backup ' + esc(bkAgo(d.last)) + '</p>' : '') +
        (list.length ? '<div class="ph-list">' + list.map((b, k) => '<button type="button" class="ph-row" data-bk-i="' + k + '"><span class="ic" style="--h:' + (b.kind === 'daily' ? '#3fb58a' : b.kind === 'manual' ? '#7466d4' : '#e0a24f') + '">' + App.ico('save') + '</span>' +
          '<span class="nm"><b>' + esc(bkWhen(b.created)) + '</b><span>' + plural(b.entries, 'entry', 'entries') + ' · ' + plural(b.people, 'person', 'people') + ' · ' + esc(bkKind(b.kind)) + '</span></span><span class="go">›</span></button>').join('') + '</div>'
          : '<div class="ph-empty" style="padding:14px 4px">No backups yet. Tap Back up now, or wait for tonight\'s automatic one.</div>') +
        '<a class="bk-folder" href="' + esc(d.folder_url) + '" target="_blank" rel="noopener">Open the folder in Google Drive ›</a>';
    } catch (ex) {
      host.innerHTML = '<div class="pss-warn">' + (/authorizeDrive/.test(ex.message)
        ? '<b>Drive backups are not switched on yet.</b> The owner gives a one-time OK in Google: open the RuPeace script and run <b>authorizeDrive</b>. Until then, Back up now saves a file to Downloads.'
        : esc(ex.message)) + '</div>';
    }
  };
  draw();
  host.addEventListener('click', e => {
    const r = e.target.closest('[data-bk-i]'); if (!r) return;
    const b = list[Number(r.dataset.bkI)];
    const d = App.bsheet({ title: 'Restore this backup?', cls: 'qa pss-sheet', focus: false, body:
      '<div class="bk-pick"><span class="ic" style="--h:var(--accent)">' + App.ico('save') + '</span><span><b>' + esc(bkWhen(b.created)) + '</b><small>' + plural(b.entries, 'entry', 'entries') + ' · ' + plural(b.people, 'person', 'people') + ' · ' + plural(b.accounts, 'account') + ' · ' + esc(bkKind(b.kind)) + '</small></span></div>' +
      '<div class="pss-warn"><b>Everything in RuPeace is replaced</b> with this backup, on every phone. What is here now is backed up to Drive first, so nothing is lost. ' + (App.security ? 'Your sign-in and PIN stay as they are.' : 'PINs stay as they are.') + '</div>' +
      '<div class="qa-err" role="alert" data-err></div>' +
      '<div class="qa-foot"><button type="button" class="btn" data-bs-close>Cancel</button><button type="button" class="btn primary" data-go>Restore</button></div>' });
    const go = d.querySelector('[data-go]'), err = d.querySelector('[data-err]');
    go.onclick = async () => {
      go.disabled = true; go.textContent = 'Restoring…'; err.textContent = '';
      try {
        const res = await App.api.post('/api/backups/restore', { id: b.id, confirm: 'REPLACE' });
        await App.loadOptions();
        d.close2();
        App.toast('Restored · ' + ((res.restored && res.restored.entries) || 0) + ' entries');
        location.replace('#/home'); App.refresh();
      } catch (ex) { err.textContent = ex.message; go.disabled = false; go.textContent = 'Restore'; }
    };
  });
  el.querySelector('[data-bknow]').onclick = async e => {
    const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Backing up…';
    try { const r = await backupNow('manual'); App.toast(r.drive ? 'Backed up to Google Drive' : 'Saved to Downloads · ' + r.rows + ' rows'); if (r.drive) draw(); }
    catch (ex) { App.fail(ex); }
    btn.disabled = false; btn.textContent = 'Back up now';
  };
  el.querySelector('[data-backup]').onclick = async e => {
    const btn = e.currentTarget; btn.disabled = true;
    try { App.toast('Saved to Downloads · ' + (await saveBackup()) + ' rows'); } catch (ex) { App.fail(ex); }
    btn.disabled = false;
  };
  el.querySelector('[data-reset]').onclick = () => {
    const drv = !!App.security;                                      // app 2.0: the family file in Google Drive
    const d = App.bsheet({ title: 'Reset data', cls: 'qa pss-sheet', focus: false, body: (drv
      ? '<div class="pss-warn"><b>This erases everything</b> in the family\'s file, on every phone: entries, accounts, categories, loans, savings, recurring rows, events, bombs, plans and the family list.</div>' +
        '<p class="pss-lead" style="margin:0">A backup goes to Google Drive first, so you can bring it back from this page. You stay signed in, with the same PIN; you are added back as the first person.</p>'
      : '<div class="pss-warn"><b>This erases everything</b> on Google and on every phone: entries, accounts, categories, loans, savings, recurring rows, planned expenses, plans, ' +
        'the family and every PIN, including yours. Nothing is kept.</div>' +
      '<p class="pss-lead" style="margin:0">A backup goes to Google Drive first. RuPeace then opens like a fresh install: you will need the <b>setup code</b>, and it offers to bring that backup back.</p>') +
      '<div class="pss-f"><label class="qa-cap" for="pss_reset">Type RESET to confirm</label><input type="text" id="pss_reset" autocomplete="off" autocapitalize="characters" placeholder="RESET" data-rs></div>' +
      '<div class="qa-err" role="alert" data-err></div>' +
      '<div class="qa-foot"><button type="button" class="btn" data-bs-close>Cancel</button><button type="button" class="btn danger" data-go>Erase everything</button></div>' });
    const inp = d.querySelector('[data-rs]'), err = d.querySelector('[data-err]'), go = d.querySelector('[data-go]');
    go.onclick = async () => {
      if (inp.value.trim().toUpperCase() !== 'RESET') { err.textContent = 'Type RESET to confirm'; inp.focus(); return; }
      inp.blur();
      const body = d.querySelector('.bs-body'), was = body.innerHTML;
      body.innerHTML = '<div class="rs-busy" role="status"><span class="bk-spin"></span><b>Backing up and erasing…</b><small>A backup goes to Google Drive, then everything is erased. This takes a few seconds; keep the app open.</small></div>';
      d.querySelector('.bs-x').hidden = true;
      const close2 = d.close2; d.close2 = () => {};                             // Back or a tap outside does not close it half way
      try {
        try { await App.api.post('/api/reset', { confirm: 'RESET', backup: true }); }           // one trip: backup and erase
        catch (ex) {
          if (!/Drive/.test(ex.message)) throw ex;
          await saveBackup('before-reset');                                    // Drive backups not switched on: a file on the phone
          await App.api.post('/api/reset', { confirm: 'RESET' });
        }
        // the app restarts from scratch (google/client/bridge.js)
      } catch (ex) {
        body.innerHTML = was; d.querySelector('.bs-x').hidden = false; d.close2 = close2;
        d.querySelector('[data-err]').textContent = ex.message;
        d.querySelector('[data-go]').onclick = go.onclick;
      }
    };
  };
  const mv = App.settingsTabs.find(t => t.id === 'move');
  if (mv) await mv.render(el.querySelector('[data-move]'));
};

/* ---------- Help and tour (core/phone-guide.js) ---------- */
S.help = async el => { if (App.guide) App.guide.help(el, top('Help', '#/account')); else el.innerHTML = top('Help', '#/account'); };

/* ---------- Look ---------- */
S.look = async el => {
  el.innerHTML = top('Look', '#/account') +
    '<div class="ph-card pss-look"><div class="hd"><div><h3>Theme</h3><small>Light, dark, or follow the phone setting. Saved on this device.</small></div></div>' + App.themeSeg() + '</div>' +
    '<section class="ph-hero"><div class="lbl"><span>Preview</span></div><div class="big">₹42,500</div><div class="note">Cards and lists follow the theme you pick.</div></section>';
};

/* ---------- any other Settings tab (added later by another file): its desktop render, inside a phone screen ---------- */
S.tab = async (el, id) => {
  const t = App.settingsTabs.find(x => x.id === id);
  el.innerHTML = top(t ? t.label : 'Family Setup', HUB) + '<div class="pss-tab" data-tab></div>';
  if (t) await t.render(el.querySelector('[data-tab]'));
  else el.querySelector('[data-tab]').innerHTML = '<div class="ph-card ph-empty">This part of Settings is not in this version.</div>';
};

/* ================= first-run setup (#24, approved previews p81a): a new family is taken through these steps in turn =================
   #/welcome is the warm welcome; Start opens step 1. Each step is the real page (#/settings?s=<page>&su=<step>) with a
   setup bar on top: what to do here, a big Add button, Previous and Next. "Must do" steps wait for an answer (add one, or
   the step's "none" answer: "It is just me", "Nothing regular"); optional ones have Skip. While setup runs, the bottom
   bar is hidden and every other screen opens the step that is next, so closing the app picks up where it was.
   The progress (started, skipped steps, "none" answers, done) is kept on this phone: rp.setup.<family>. A family that
   already has accounts and never started this is not asked (it was set up before). Afterwards each page is
   reached the usual way (Family Setup, Ahead, Account), with nothing locked. */
const suKey = () => 'rp.setup.' + ((App.family && App.family.code) || 'here');
const suGet = () => { try { return JSON.parse(localStorage.getItem(suKey()) || '{}') || {}; } catch (e) { return {}; } };
const suSet = st => { try { localStorage.setItem(suKey(), JSON.stringify(st)); } catch (e) { /* storage blocked */ } };
const suPut = (k, id) => { const st = suGet(); st[k] = Object.assign({}, st[k], { [id]: Date.now() }); suSet(st); };
const smsHere = () => !!(App.sms && App.sms.available());
const SETUP_ALL = [
  { id: 'people', s: 'family', t: 'Your family', need: 1, ic: 'family', add: 'Add a person', none: 'It is just me',
    say: 'Add everyone in your family whose money comes in or goes out. You are already on the list.' },
  { id: 'accounts', s: 'accounts', q: { k: 'bank' }, t: 'Bank accounts and cash', need: 1, ic: 'bank', add: 'Add a bank account',
    say: 'Add each bank account and how much is in it today. Add cash too, if you want to keep track of it. You need at least one.' },
  { id: 'cards', s: 'accounts', q: { k: 'card' }, t: 'Credit cards', ic: 'card', add: 'Add a credit card',
    say: 'Add each credit card. Its bill date and due date help the app remind you to pay.' },
  { id: 'loans', s: 'loans', t: 'Loans', ic: 'bank', add: 'Add a loan',
    say: 'Add any loan, like a home, car or gold loan. The app works out the monthly EMI for you.' },
  { id: 'savings', s: 'savings', t: 'Savings', ic: 'piggy', add: 'Add a savings place',
    say: 'Add where you save money, like mutual funds, PPF, FDs or gold, and how much each is worth today.' },
  { id: 'regular', s: 'recurring', q: { t: 'income' }, t: 'Regular money in and out', need: 1, ic: 'repeat', add: 'Add income', none: 'Nothing regular',
    say: 'Add money that comes every month, like salary, and bills that come back, like rent, school fees or insurance.' },
  { id: 'sms', s: 'sms', t: 'Bank messages', rec: 1, ic: 'phone', add: 'Turn on bank messages',
    say: 'Let RuPeace read bank messages on this phone. Then most of your spending gets added by itself.' },
];
/** the steps on this phone (Bank messages only where the Android app can read them) */
App.setupSteps = () => SETUP_ALL.filter(x => x.id !== 'sms' || smsHere());
Object.defineProperty(App, 'SETUP', { get: App.setupSteps, configurable: true });
App.setupHref = id => { const st = SETUP_ALL.find(x => x.id === id) || SETUP_ALL[0]; return HUB + '?' + App.qs(Object.assign({ s: st.s }, st.q || {}, { su: st.id })); };
App.setupState = suGet;
App.setupStart = () => { const st = suGet(); if (!st.started) { st.started = Date.now(); suSet(st); } };
/** setup is running: a new family (no accounts yet), or one started on this phone and not finished */
App.setupActive = () => {
  if (!App.opt) return false;
  const st = suGet(); if (st.done) return false;
  return !App.people().length || !App.accounts().length || !!st.started;
};
/** [answered?] for each step on this phone */
App.setupStatus = async () => {
  const st = suGet(), skip = st.skip || {}, none = st.none || {}, o = k => (App.opt[k] || []).filter(x => x.active !== 0);
  const [rec, sv] = await Promise.all([App.api.get('/api/setup/recurring').catch(() => ({ rows: [] })), App.api.get('/api/setup/savings_places').catch(() => ({ rows: [] }))]);
  const accts = o('accounts'), recs = (rec.rows || []).filter(r => r.active !== 0), places = (sv.rows || []).filter(p => p.active !== 0);
  const done = {
    people: App.familyDone(), accounts: accts.some(a => a.kind !== 'card'), cards: accts.some(a => a.kind === 'card') || !!skip.cards,
    loans: o('loans').length > 0 || !!skip.loans, savings: places.length > 0 || !!skip.savings, regular: recs.length > 0 || !!none.regular,
    sms: !!(App.sms && App.sms.on && App.sms.on()) || !!skip.sms,
  };
  return App.setupSteps().map(x => !!done[x.id]);
};
/* while setup runs: no bottom bar, and every other screen opens the step that is next (core/core.js asks before drawing) */
App.setupGuard = name => {
  const on = App.setupActive();
  document.documentElement.classList.toggle('rp-setup', on);
  if (!on || name === 'welcome' || name === 'settings') return false;
  location.replace('#/welcome');
  return true;
};
App.backHooks.push(() => {                                    // Back during setup: the step before, never out of setup
  if (!App.setupActive() || document.querySelector('dialog[open]:not([data-closing])')) return false;
  const su = qp('su'), S_ = App.setupSteps(), k = S_.findIndex(x => x.id === su);
  if (k > 0) { location.hash = App.setupHref(S_[k - 1].id); return true; }
  return 'exit';                                              // the welcome or step 1: Back puts the app away
});
const setupBar = async (el, id) => {
  const S_ = App.setupSteps(), k = S_.findIndex(x => x.id === id); if (k < 0) return;
  const st = S_[k], ok = await App.setupStatus(), done = ok[k], nx = S_[k + 1], flow = App.setupActive(), su = suGet();
  if (flow) App.setupStart();
  const part = id === 'regular' ? (qp('t') === 'out' ? 'out' : 'in') : '';
  const noneOn = st.none && (id === 'people' ? (() => { try { return localStorage.getItem('rp.familySolo') === '1'; } catch (e) { return false; } })() : !!(su.none || {})[id]);
  const tag = st.need ? '<span class="su-tag">Must do</span>' : st.rec ? '<span class="su-tag rec">Recommended</span>' : '<span class="su-tag opt">Optional</span>';
  const addLbl = part === 'out' ? 'Add a bill' : st.add;
  const bar = document.createElement('div');
  bar.className = 'su-bar';
  bar.innerHTML = '<div class="su-head"><span>Step ' + (k + 1) + ' of ' + S_.length + '</span>' + (flow ? tag : '<a href="#/home" class="su-exit">Close</a>') + '</div>' +
    '<div class="su-dots" aria-hidden="true">' + S_.map((x, j) => '<i class="' + (ok[j] ? 'ok' : '') + (j === k ? ' on' : '') + '"></i>').join('') + '</div>' +
    (part ? '<div class="su-parts" role="group" aria-label="Show"><a class="pchip" aria-pressed="' + (part === 'in') + '" href="' + esc(HUB + '?s=recurring&t=income&su=regular') + '">Money coming in</a>' +
      '<a class="pchip" aria-pressed="' + (part === 'out') + '" href="' + esc(HUB + '?s=recurring&t=out&su=regular') + '">Bills going out</a></div>' : '') +
    '<p class="su-say">' + esc(st.say) + '</p>' +
    '<button type="button" class="btn su-add' + (done && !noneOn ? ' again' : '') + '" data-new>' + App.ico('plus') + '<span>' + esc(addLbl) + '</span></button>' +
    (id === 'accounts' && !App.accounts().some(a => a.kind === 'cash' && a.active !== 0) ? '<button type="button" class="su-link" data-su-cash>+ Add cash (money in hand)</button>' : '') +
    (st.none && (!done || noneOn) ? '<button type="button" class="su-none' + (noneOn ? ' on' : '') + '" data-su-none aria-pressed="' + !!noneOn + '">' + (noneOn ? '✓ ' : '') + esc(st.none) + '</button>' : '') +
    '<div class="su-nav">' + (k ? '<a class="btn su-prev" href="' + esc(App.setupHref(S_[k - 1].id)) + '"><span class="ar">‹</span> Back</a>' : '<span></span>') +
      (done ? (nx ? '<a class="btn su-next primary" href="' + esc(App.setupHref(nx.id)) + '"><span>Next</span> <span class="ar">›</span></a>' : '<button type="button" class="btn su-next primary" data-su-finish><span>Finish</span> <span class="ar">›</span></button>')
        : st.need ? '<span class="btn su-next su-wait" aria-disabled="true"><span>Next</span> <span class="ar">›</span></span>'
        : '<button type="button" class="btn su-next" data-su-skip><span>' + (st.rec ? 'Not now' : 'Skip') + '</span> <span class="ar">›</span></button>') + '</div>' +
    (flow && st.need && !done ? '<p class="su-note">' + (st.none ? 'Add one, or tap “' + esc(st.none) + '”, to go on.' : 'Add one to go on.') + '</p>' : '') +
    (flow && k === 0 ? '<p class="su-note">You can close the app any time. It opens here again.</p>' : '');
  const topEl = el.querySelector('.ph-top');
  if (topEl) {
    topEl.after(bar);
    const t = topEl.querySelector('.ph-title'); if (t) t.textContent = st.t;
    const b = topEl.querySelector('[data-back]');
    if (b) { if (flow && !k) b.style.visibility = 'hidden'; b.dataset.back = flow ? (k ? App.setupHref(S_[k - 1].id) : '') : '#/account'; }
    const plus = topEl.querySelector('.pss-plus'); if (plus) plus.remove();                // the big Add button is enough
    el.querySelectorAll('.ph-empty').forEach(n => { n.innerHTML = n.innerHTML.replace(/Tap \+ to add/g, 'Tap the button above to add').replace(/Tap \+/g, 'Tap the button above'); });
  } else el.prepend(bar);
  bar.addEventListener('click', async e => {
    if (e.target.closest('[data-su-none]')) {
      if (id === 'people') { try { if (noneOn) localStorage.removeItem('rp.familySolo'); else localStorage.setItem('rp.familySolo', '1'); } catch (ex) { /* ignore */ } }
      else { const s2 = suGet(); s2.none = Object.assign({}, s2.none); if (noneOn) delete s2.none[id]; else s2.none[id] = Date.now(); suSet(s2); }
      App.refresh(); return;
    }
    const finish = async () => {                              // the last step: done, if every "must do" step has its answer
      const ok2 = await App.setupStatus();
      if (!S_.every((x, j) => !x.need || ok2[j])) { location.hash = '#/welcome'; return; }   // one is still open: it opens there
      const s2 = suGet(); s2.done = Date.now(); suSet(s2);
      document.documentElement.classList.remove('rp-setup');
      if (App.guide && App.guide.setupFinished) App.guide.setupFinished();
      location.hash = '#/home';
    };
    if (e.target.closest('[data-su-skip]')) { suPut('skip', id); if (nx) location.hash = App.setupHref(nx.id); else finish(); return; }
    if (e.target.closest('[data-su-finish]')) { finish(); return; }
    if (e.target.closest('[data-su-cash]')) { try { await setup.add('accounts', { name: 'Cash', kind: 'cash', opening_date: App.today() }); App.toast('Cash added'); App.refresh(); } catch (ex) { App.fail(ex); } }
  });
};

/* ---------- Bank messages as a setup step (the Android app only): the Add button opens the real Bank messages sheet ---------- */
S.sms = async el => {
  const on = !!(App.sms && App.sms.on && App.sms.on());
  el.innerHTML = top('Bank messages', '#/account') +
    '<div class="ph-card sm-step"><ul class="sm-ticks">' + ['Only messages from banks and cards are read. Chats and OTPs are skipped.', 'Nothing leaves this phone until you say yes to an entry.', 'You can turn it off any time.'].map(t =>
      '<li><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' + t + '</li>').join('') + '</ul>' +
    (on ? '<p class="sm-on">✓ Bank messages are on</p>' : '') + '</div>';
  el.addEventListener('click', e => { if (e.target.closest('[data-new]') && App.sms) App.sms.settings({ stay: true }); });
};

/* ================= Account (the photo top right opens it): who you are, sync, family, this phone, the app ================= */
const ACI = {
  sync: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.6-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.6 4.5L20 16"/><path d="M20 20v-4h-4"/></svg>',
  invite: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="8" r="4"/><path d="M3 20a7 7 0 0 1 12-4.9"/><path d="M19 14v6M16 17h6"/></svg>',
  dark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  light: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18h2"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
};
const THEME_NAME = { light: 'Light', dark: 'Dark', auto: 'Follow phone' };
const THEME_NEXT = { light: 'dark', dark: 'auto', auto: 'light' };
const themeLabel = k => 'Theme: ' + THEME_NAME[k] + '. Tap to change';
App.phonePage('account', {
  title: 'Account',
  async render(el) {
    const me = App.me() || {}, pr = App.profile || {}, fam = App.family;
    const name = pr.name || me.name || 'You', email = (fam && App.familyEmail ? App.familyEmail() : '') || (App.opt && App.opt.me && App.opt.me.email) || me.email || '';
    const pic = pr.photo ? '<img src="' + esc(pr.photo) + '" alt="" referrerpolicy="no-referrer" onerror="this.remove()">' : '';
    const syncOn = !!(App.syncUI && App.syncUI.on && App.syncUI.on());
    const nPeople = ((App.opt && App.opt.people) || []).filter(p => p.active !== 0).length;
    const lr = (href, ic, hue, t, sub) => '<a class="ph-row" href="' + href + '"><span class="ic" style="--h:' + hue + '">' + App.ico(ic) + '</span><span class="nm"><b>' + esc(t) + '</b><span>' + esc(sub) + '</span></span><span class="go">' + I.right + '</span></a>';
    el.className = 'ph pss pss-account';
    el.innerHTML = '<div class="ph-top"><div class="pss-tl"><button type="button" class="ph-ib" data-acc-back aria-label="Back">' + I.left + '</button><div class="ph-title">Account</div></div>' +
      '<button type="button" class="ac-theme" data-ac-theme aria-label="' + themeLabel(App.themePref()) + '">' + ACI[App.themePref()] + '</button></div>' +
      '<section class="ac-prof"><span class="ac-av">' + pic + '<span>' + esc(name.trim().charAt(0).toUpperCase()) + '</span></span><span class="ac-who"><b>' + esc(name) + '</b>' +
        (email ? '<span>' + esc(email) + '</span>' : '') + (fam && fam.name ? '<span>' + esc(fam.name) + '</span>' : '') + (syncOn ? App.syncUI.line() : '') + '</span></section>' +
      /* round actions (approved): Sync now, Invite family, Share app; the theme is the one button on the title line */
      '<div class="ac-acts">' +
        (syncOn ? '<button type="button" class="ac-act" data-sync-act="retry" data-sync-round><i>' + ACI.sync + '</i>Sync now</button>' : '') +
        (fam ? '<button type="button" class="ac-act" data-ac-invite><i>' + ACI.invite + '</i>Invite family</button>' : '<a class="ac-act" href="' + HUB + '?s=family"><i>' + ACI.invite + '</i>Family</a>') +
        '<button type="button" class="ac-act" data-ac-share><i>' + ACI.share + '</i>Share app</button>' +
      '</div>' +
      cap('Family') + '<div class="ph-card ph-list" data-ac-family>' +
        lr(HUB + '?s=family', 'family', '#c77aa8', 'Family', nPeople + ' ' + (nPeople === 1 ? 'person' : 'people') + (fam ? ' · who earns, family code' : ' · who earns')) +
        lr(HUB + '?s=accounts', 'card', '#7466d4', 'Accounts and cards', (App.opt.accounts || []).filter(a => a.active !== 0).length + ' accounts and cards') +
        lr(HUB + '?s=categories', 'tag', '#e0a24f', 'Categories and budgets', (App.opt.categories || []).filter(c => c.active !== 0).length + ' categories') + '</div>' +
      cap('This phone') + '<div class="ph-card ph-list">' + lr(HUB + '?s=security', 'lock', '#4e9fd1', 'Security', App.security ? 'PIN, fingerprint' : 'PINs') +
        lr(HUB + '?s=backup', 'save', '#6a8fe0', 'Backup and reset', 'Drive backups and restore') +
        (App.sms && App.sms.available() ? '<button type="button" class="ph-row" data-sms-set><span class="ic" style="--h:#2dd4bf">' + App.sms.icon() + '</span><span class="nm"><b>Bank messages</b><span>' + esc(App.sms.status()) + '</span></span><span class="go">' + I.right + '</span></button>' : '') + '</div>' +
      cap('App') + '<div class="ph-card ph-list">' +
        lr(HUB + '?s=help', 'target', '#3aaea3', 'Help', 'See any of the short guides again') + '</div>' +
      (App.signOut ? '<button type="button" class="btn ac-out" data-signout>Sign out</button>' : '') +
      (App.deleteMyData ? '<button type="button" class="ac-del" data-delmine>Delete my RuPeace data</button>' : '');
    setupNotes().then(n => { const set = (q, h) => { const x = el.querySelector('a[href="' + HUB + '?s=' + q + '"] .nm span'); if (x) x.innerHTML = h; }; set('accounts', n.acc); set('categories', n.cat); }).catch(() => {});
    el.addEventListener('click', e => {
      if (e.target.closest('[data-acc-back]')) { if (history.length > 1) history.back(); else location.hash = '#/home'; return; }
      if (e.target.closest('[data-signout]')) App.signOut();
      if (e.target.closest('[data-delmine]')) return deleteMine();
      if (e.target.closest('[data-sms-set]')) return App.sms.settings();
      if (e.target.closest('[data-ac-invite]')) return App.inviteSheet();
      if (e.target.closest('[data-ac-share]')) return App.shareApp();
      const tb = e.target.closest('[data-ac-theme]');
      if (tb) {                                                     // one tap, the next look: light -> dark -> follow the phone
        const k = THEME_NEXT[App.themePref()] || 'light';
        App.setTheme(k);
        tb.innerHTML = ACI[k]; tb.setAttribute('aria-label', themeLabel(k));
        tb.classList.remove('spin'); void tb.offsetWidth; tb.classList.add('spin');
        App.toast('Theme: ' + THEME_NAME[k]);
      }
    });
    if (syncOn) App.syncUI.paint();
  },
});

/* Delete my RuPeace data: type DELETE, then the family file goes (or, for someone who joined, they leave it) */
function deleteMine() {
  const d = App.bsheet({ title: 'Delete my RuPeace data', cls: 'qa pss-sheet', focus: false, body:
    '<div class="pss-warn"><b>If you started this family,</b> its file goes to the bin in your Google Drive, so everyone in the family loses it. ' +
      '<b>If you joined,</b> you leave the family; their data stays with them.</div>' +
    '<p class="pss-lead" style="margin:0">RuPeace is then signed out and its access to your Google account is removed. Things in the Drive bin are deleted for good after 30 days.</p>' +
    '<label class="pss-chk"><input type="checkbox" data-delbk> Also delete my backups (the "RuPeace backups" folder)</label>' +
    '<div class="pss-f"><label class="qa-cap" for="pss_del">Type DELETE to confirm</label><input type="text" id="pss_del" autocomplete="off" autocapitalize="characters" placeholder="DELETE" data-del></div>' +
    '<div class="qa-err" role="alert" data-err></div>' +
    '<div class="qa-foot"><button type="button" class="btn" data-bs-close>Cancel</button><button type="button" class="btn danger" data-go>Delete</button></div>' });
  const inp = d.querySelector('[data-del]'), err = d.querySelector('[data-err]'), go = d.querySelector('[data-go]');
  go.onclick = async () => {
    if (inp.value.trim().toUpperCase() !== 'DELETE') { err.textContent = 'Type DELETE to confirm'; inp.focus(); return; }
    go.disabled = true; go.textContent = 'Deleting…'; err.textContent = '';
    try { await App.deleteMyData(d.querySelector('[data-delbk]').checked); }
    catch (ex) { err.textContent = ex.message; go.disabled = false; go.textContent = 'Delete'; }
  };
}

/* ---------- Security: PIN and fingerprint for this phone (app 2.0), or the PINs page (the old sign-in) ---------- */
S.security = async el => {
  const sec = App.security;
  if (!sec) { const pins = App.settingsTabs.find(t => t.id === 'pins'); if (pins) { location.replace(HUB + '?s=pins'); } else el.innerHTML = top('Security', '#/account') + '<div class="ph-card ph-empty">Nothing to set here.</div>'; return; }
  const st = sec.state();
  el.innerHTML = top('Security', '#/account') +
    '<div class="ph-card ph-list">' +
      '<button type="button" class="ph-row" data-sec="pin"><span class="ic" style="--h:#4e9fd1">' + App.ico('lock') + '</span><span class="nm"><b>Change PIN</b><span>The PIN that opens RuPeace on this phone</span></span><span class="go">' + I.right + '</span></button>' +
      (st.bioAvailable ? '<button type="button" class="pss-sw" role="switch" data-sec="bio" aria-checked="' + !!st.bio + '"><span>Unlock with fingerprint<small>Fingerprint or face; the PIN still works</small></span><i></i></button>' : '') +
    '</div>';
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-sec]'); if (!b) return;
    const k = b.dataset.sec;
    if (k === 'pin') { if (await sec.changePin()) App.toast('PIN changed'); return; }
    if (k === 'bio') { const on = b.getAttribute('aria-checked') !== 'true'; const ok = await sec.setBio(on); b.setAttribute('aria-checked', String(ok ? on : !on)); if (ok) App.toast(on ? 'Fingerprint unlock is on' : 'Fingerprint unlock is off'); }
  });
};

/* ================= the route ================= */
let lastKey = null;
App.phonePage('settings', {
  title: 'Family Setup',
  async render(el, ctx) {
    const p = ctx.params, s = p.get('s') || 'hub', id = p.get('id');
    el.className = 'ph pss pss-' + s;
    el.dataset.key = s + ':' + (id || '');
    await (S[s] || S.hub)(el, id);
    if (p.get('su')) { el.classList.add('pss-setup'); await setupBar(el, p.get('su')); }
    el.addEventListener('click', e => { const b = e.target.closest('[data-back]'); if (b) { if (p.get('su')) { if (b.dataset.back) location.hash = b.dataset.back; return; } goBack(b.dataset.back); } });
  },
  after(el) { if (el.dataset.key !== lastKey) { lastKey = el.dataset.key; window.scrollTo(0, 0); } },
});
})();
