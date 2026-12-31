/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* Settings: one app-style screen per list. Registered with App.phonePage('settings').
   Screens are #/settings?s=<screen>[&id=<id>]: family, accounts, categories, loans, loan, savings, place, recurring, oneoffs,
   pins (the old PIN sign-in only), backup, look, tab (a Settings tab another file adds with App.settingsTab).
   Edits go through the /api/setup/<table> routes, in a slide-up sheet (App.bsheet).
   This file has the shared parts (look, helpers, the edit sheet, field sets), the hub, Accounts and cards, Categories
   and the route. Family and Account: phone-family.js; the Ahead items: phone-ahead-setup.js; Backup: phone-backup.js;
   first-run setup: phone-setup.js. They take the shared parts from App.ps. */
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
.pss-lead{color:var(--muted);font-size:13px;margin:-8px 2px 0}.ph>.pss-lead{margin-top:-4px}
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
.pss-cards{display:flex;flex-direction:column;gap:10px}
.pss-bc{position:relative;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;gap:12px;width:100%;min-height:178px;padding:16px 18px;border:0;border-radius:22px;color:#fff;text-align:left;font:inherit;cursor:pointer;background:var(--g);box-shadow:var(--hero-shadow)}
.pss-bc::before{content:"";position:absolute;width:220px;height:220px;right:-70px;top:-110px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.2),transparent 70%);pointer-events:none}
.pss-bc::after{content:"";position:absolute;width:180px;height:180px;left:-60px;bottom:-120px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.1),transparent 70%);pointer-events:none}
.pss-bc>*{position:relative;z-index:1}
.pss-bc .top{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12.5px;font-weight:600;color:rgba(255,255,255,.88)}
.pss-bc .top span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
.pss-bc .chipi{position:relative;width:34px;height:25px;border-radius:6px;flex:none;background:linear-gradient(135deg,#f6dd8a,#c9a13e 55%,#e9c866);box-shadow:inset 0 0 0 1px rgba(120,85,10,.35)}
.pss-bc .chipi::before{content:"";position:absolute;inset:8px 0;border-top:1px solid rgba(120,85,10,.4);border-bottom:1px solid rgba(120,85,10,.4)}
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
.pss-rings{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));align-items:start;gap:20px 6px;padding:6px 0}
.pss-rg{display:block;min-width:0;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:center;cursor:pointer}
.pss-rg.off{opacity:.8}
.pss-ring{position:relative;display:grid;place-items:center;width:78px;height:78px;margin:0 auto 9px}
.pss-ring>svg{position:absolute;inset:0;width:78px;height:78px;transform:rotate(-90deg)}
.pss-ring>svg circle{fill:none;stroke-width:6}
.pss-ring .bg{stroke:var(--grid)} .pss-ring .fg{stroke:var(--accent);stroke-linecap:round}
.over .pss-ring .fg{stroke:var(--bad)} .good .pss-ring .fg{stroke:var(--good)}
.pss-ring .e{display:grid;place-items:center;font-size:30px;line-height:1}
.pss-rg b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;padding:0 2px;font-size:14px;font-weight:600;line-height:1.25;overflow-wrap:anywhere}
.pss-rg small{display:block;margin-top:2px;font-size:13.5px;line-height:1.3;color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums}
@media(max-width:350px){.pss-rg small{white-space:normal;text-wrap:balance}.pss-rg b{font-size:11.5px;letter-spacing:-.02em;padding:0}}
.pss-rg.over small{color:var(--bad)} .pss-rg.good small{color:var(--good)}
.pss-tabs button{min-height:40px;font-size:13px;padding:0 4px}
.pss section>.pss-hid{margin-top:6px}
.pss-fix{height:calc(100vh - var(--ct,0px));height:calc(100dvh - var(--ct,0px));margin-bottom:calc(-104px - env(safe-area-inset-bottom))}.pss-fix>*{flex:none}
.pss-fix>[data-catgroup]{flex:1;min-height:0;overflow:hidden auto;overscroll-behavior:contain;border-radius:20px 20px 0 0;padding-bottom:calc(96px + env(safe-area-inset-bottom))}
.pss-fix>[data-catgroup].sc{-webkit-mask-image:linear-gradient(transparent,#000 18px);mask-image:linear-gradient(transparent,#000 18px)}
.pss-q4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-items:start;gap:14px 2px;padding:4px 0}
.pss-rings+.pss-q4{margin-top:14px;padding-top:16px;border-top:1px solid var(--border)}
.pss-q4 button{min-width:0;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:center;cursor:pointer}
.pss-q4 .o{display:grid;place-items:center;width:52px;height:52px;margin:0 auto 6px;border-radius:50%;background:var(--surface-3);font-size:24px;line-height:1}
.pss-q4 .o .ico{width:26px;height:26px}.pss-q4 .o.d{background:none;border:1.5px dashed var(--muted);color:var(--muted)}.pss-q4 .o i{font-style:normal}.pss-more .o.d{border-color:var(--chip-line)}
.pss-q4 b{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;font-size:12px;letter-spacing:-.01em;font-weight:600;line-height:1.25;overflow-wrap:anywhere;color:var(--ink-2)}
.pss-more{margin:14px 0 -14px;border-top:1px solid var(--border)}.pss-more[open]{margin-bottom:0}
.pss-more>summary{list-style:none;display:flex;align-items:center;gap:8px;min-height:50px;font-size:14px;font-weight:600;cursor:pointer}.pss-more>summary::-webkit-details-marker{display:none}
.pss-more>summary span{flex:1}.pss-more>summary em{font-style:normal;font-weight:500;color:var(--muted)}
.pss-more>summary::after{content:"›";font-size:20px;line-height:1;color:var(--muted);transition:transform .15s}.pss-more[open]>summary::after{transform:rotate(90deg)}
@media(max-width:350px){.pss-q4{grid-template-columns:repeat(3,minmax(0,1fr))}.pss-tabs button{font-size:12px;padding:0 2px}}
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
.pss-row>input[type=month]{position:relative;padding-right:30px!important;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%238f98bd' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='5' width='18' height='16' rx='3'/%3E%3Cpath d='M16 3v4M8 3v4M3 10h18'/%3E%3C/svg%3E") no-repeat right 8px center/15px 15px;cursor:pointer}
.pss-row>input[type=month]::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:auto;height:auto;opacity:0;cursor:pointer}
.pss-row>input[type=month]::-webkit-datetime-edit{text-align:right}
.pss-mph{flex:none;width:0;margin-left:-10px;position:relative}
.pss-mph i{display:none;position:absolute;right:31px;top:0;transform:translateY(-50%);white-space:nowrap;font:500 15px/1.2 var(--font);color:color-mix(in srgb,var(--muted) 80%,transparent);pointer-events:none}
.pss-row>input[type=month].mt:not(:focus)::-webkit-datetime-edit{opacity:0}.pss-row>input[type=month].mt:not(:focus)+.pss-mph i{display:block}
@media (pointer:coarse){.pss-row>input[type=month].mt::-webkit-datetime-edit{opacity:0}.pss-row>input[type=month].mt+.pss-mph i{display:block}}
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
.pss-swr{display:flex;align-items:center}.pss-swr>label{padding-left:2px;font:600 14.5px/1.3 var(--font);cursor:pointer}.pss-swr>.hi-i{flex:none;position:relative;z-index:1}.pss-swr>.pss-sw{flex:1;width:auto;justify-content:flex-end}
.pss-ddm .pss-wide{min-width:226px;box-sizing:border-box}
.pss-sw small{display:block;font-size:12.5px;color:var(--muted);font-weight:500}
.pss-sw i{flex:none;width:48px;height:28px;border-radius:999px;background:color-mix(in srgb,var(--muted) 38%,transparent);position:relative;transition:background .15s}
.pss-sw i::after{content:"";position:absolute;top:3px;left:3px;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .15s}
.pss-sw[aria-checked="true"] i{background:var(--accent)}
.pss-sw[aria-checked="true"] i::after{transform:translateX(20px)}
.pss-sheet .qa-foot .btn.ghost{flex:none}
.pss-tab .card{margin:0;padding:14px 16px;border-radius:20px}.pss-tab .card h2{font-size:15.5px;margin-bottom:4px}.pss-tab .card>p{font-size:12.5px;color:var(--muted)}
.pss-tab .btn{min-height:44px}
.pss-look .tseg button{min-height:44px;font-size:13.5px}
.pss-actions{display:flex;flex-direction:column;gap:10px}
a.ph-tap{display:block;color:inherit;text-decoration:none;cursor:pointer}a.ph-tap:hover{text-decoration:none;border-color:color-mix(in srgb,var(--accent) 40%,var(--glass-border))}
.pss-actions .btn{min-height:48px;justify-content:center;font-size:14.5px;border-radius:16px}
/* p104: debit cards on a bank account */
.dc-box{display:flex;flex-direction:column}
.dc-box>.qa-cap{margin:4px 0 0}
.dc-box>.hint{margin:4px 0 6px;line-height:1.4}
.dc-r{display:flex;align-items:center;gap:10px;width:100%;min-height:56px;padding:8px 0;border:0;border-top:1px solid var(--border);background:none;color:var(--ink);font:inherit;text-align:left;cursor:pointer}
.qa-cap+.dc-r{border-top:0;padding-top:10px}.dc-r>.ico{flex:none;width:20px;height:20px;color:var(--muted)}
.dc-r .nm{flex:1;min-width:0}
.dc-r .nm b{display:block;font:650 15px/1.25 var(--font)}
.dc-r .nm small{display:block;color:var(--muted);font-size:12.5px;line-height:1.35}
.dc-r .who{display:flex;align-items:center;gap:6px;flex:none;max-width:45%;font:650 14px/1.2 var(--font)}
.dc-r .who span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dc-r .who.none{color:var(--warn-ink);font-weight:600}
.dc-r>svg:last-child{flex:none;width:16px;height:16px;fill:none;stroke:var(--muted);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.dc-r.old .nm b{text-decoration:line-through;color:var(--muted)}
.dc-r .dc-old{flex:none;border:1px solid var(--chip-line);border-radius:8px;padding:2px 7px;font:700 12px/1.3 var(--font);color:var(--muted)}
.dc-add{width:100%;min-height:46px;margin:8px 0 4px;border:1px solid var(--chip-line);border-radius:999px;background:var(--chip-bg);color:var(--ink);font:650 14px/1 var(--font);cursor:pointer}
.dc-on{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:28px;padding-right:12px}
.dc-on span{color:var(--muted);font-size:14px}.dc-on b{font:650 15px/1.25 var(--font);text-align:right;overflow-wrap:anywhere}
/* accounts review: what a card owes (the line under it) */
.pss-f .ac-tip{margin:-2px 0 10px;color:var(--muted);font-size:13px;line-height:1.4}
/* closing an account (core/phone-acct-close.js): what still uses it, and a closed one's lines */
.ac-close{margin:4px 0 6px;padding:12px 14px;border:1px solid var(--warn-line);border-radius:14px;background:var(--warn-bg)}
.ac-close>.qa-cap{margin:0 0 4px}
.ac-r{display:flex;align-items:center;gap:8px;width:100%;min-height:42px;padding:6px 0;border:0;border-top:1px solid var(--warn-line);background:none;color:var(--ink);font:600 14px/1.3 var(--font);text-align:left}.qa-cap+.ac-r{border-top:0}button.ac-r{cursor:pointer}
.ac-r span{flex:1;min-width:0;overflow-wrap:anywhere}.ac-r b{flex:none;font-weight:600;color:var(--ink-2)}.ac-r>svg{flex:none;width:16px;height:16px;fill:none;stroke:var(--muted);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.ac-r u{text-decoration:none}.ac-r.stop u{text-decoration:line-through;color:var(--muted)}.ac-r small{display:block;font:500 12.5px/1.3 var(--font);color:var(--muted)}
.ac-done{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;font:500 14.5px/1.3 var(--font);color:var(--ink-2)}.ac-done span{flex:none}.ac-done b{color:var(--ink);font-weight:650;text-align:right;overflow-wrap:anywhere}.pss-f:last-child>.ac-done{margin-bottom:-14px}
`;
if (!document.getElementById('pss-css')) { const st = document.createElement('style'); st.id = 'pss-css'; st.textContent = CSS; document.head.appendChild(st); }

/* ---------- small helpers ---------- */
const I = Object.assign({}, App.ph.I, { edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>' });   // left, right, plus from phone.js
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
const ST = { paid: ['Paid', 'good'], short: ['Short', 'warn'], missed: ['Missed', 'bad'], early: ['Paid extra', 'good'], due: ['Due', 'warn'], overdue: ['Overdue', 'bad'], closed: ['Closed', ''], upcoming: ['Upcoming', ''] };
const LSTATUS = { 'not started': 'Not started', 'pre-EMI': 'Pre-EMI', 'interest only': 'Interest only', EMI: 'EMI', closed: 'Closed' };
const opts = pairs => pairs.map(([value, label, emoji]) => ({ value, label, emoji }));
const thisMonth = () => App.today().slice(0, 7);
/* ₹8.6k · ₹12k · ₹1.25L (short, for "spent / plan") */
const kfmt = (v, rupee = true) => {                                     // ₹12,500 · ₹1.25L · ₹1.5 Cr (Indian, no "k")
  v = Math.round((Number(v) || 0) * 100) / 100; const a = Math.abs(v), s = (v < 0 ? '−' : '') + (rupee ? '₹' : '');
  if (a < 1e5) return s + App.num2(a);
  return s + (a >= 1e7 ? (a / 1e7).toFixed(2) + ' Cr' : (a / 1e5).toFixed(2).replace(/\.?0+$/, '') + 'L');
};
const plural = App.plural;
/* a category of the other type is cleared when the type changes (recurring, planned, bombs) */
const catFit = v => { const c = (App.opt.categories || []).find(x => x.id === v.category_id); if (c && c.type !== v.type) v.category_id = null; };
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

/* ---------- navigation: #/settings?s=screen&id=…; its ‹ goes back with App.goBack (core/core-places.js) ---------- */
const HUB = '#/settings';
const qp = k => new URLSearchParams(location.hash.split('?')[1] || '').get(k);
/* common names offered as chips when picking a category (made when picked); everyone can rename or hide them later */
const SUGGEST = {                // offered when adding a category; the first part = google/server/categories.js DEFAULT_CATEGORIES_
  income: ['Salary', 'Business income', 'Freelance', 'Rent received', 'Interest', 'Dividends', 'Refunds & cashback', 'Gifts received', 'Other income',
    'Bonus', 'Pension', 'Sold something'],
  expense: ['Rent', 'Society maintenance', 'Electricity', 'Water', 'Cooking gas', 'Internet', 'Phone', 'Groceries', 'Milk & dairy', 'Food',
    'House help', 'Fuel', 'Cab & auto', 'Car maintenance', 'Bike maintenance', 'Medical', 'Medicines', 'Insurance', 'School fees', 'Kids',
    'Personal care', 'Shopping', 'Clothing', 'Jewellery', 'Entertainment', 'Subscriptions', 'Travel', 'Gifts & festivals', 'Miscellaneous',
    'Gym & fitness', 'Pets', 'Parking & toll', 'Books', 'Taxes', 'Bank charges', 'Hobbies', 'Laundry'],
  savings: ['SIP', 'Stocks', 'PPF', 'NPS', 'Fixed deposit', 'Recurring deposit', 'Gold', 'Chit fund', 'Emergency fund', 'EPF', 'Sukanya Samriddhi', 'Bonds'],
};
const href = (s, id) => HUB + '?' + App.qs({ s, id });
/* hint: what the page is for, behind an (i) by its title */
const top = (title, back, right, hint) => '<div class="ph-top' + (hint ? ' hi-f' : '') + '"><div class="pss-tl">' +
  (back ? '<button type="button" class="ph-ib" data-back="' + esc(back) + '" aria-label="Back">' + I.left + '</button>' : '') +
  '<div class="ph-title">' + esc(title) + (hint ? App.hintBtn(title) : '') + '</div></div>' + (hint ? '<div class="hint hi-src">' + hint + '</div>' : '') + (right || '') + '</div>';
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

/* ================= the edit sheet: every Settings form =================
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
function editSheet({ title, fields, values = {}, isNew, save, del, delLabel = 'Delete', head = null, saveLabel = null, alt = null }) {   // head(v): a live picture above the fields; alt {label, run, danger}: a second button in place of Delete
  const v = Object.assign({}, values);
  fields.forEach(f => { if (f.init) f.init(v); });
  fields.forEach(f => { if ((f.type === 'money' || f.type === 'num' || f.type === 'int') && v[f.key] != null && v[f.key] !== '') v[f.key] = String(v[f.key]); });
  const d = App.bsheet({
    title, cls: 'qa pss-sheet', focus: false,   // nothing is picked out as it opens: the ring used to land on the cross
    body: (head ? '<div class="pss-head" data-head></div>' : '') + '<div class="pss-ff" data-ff></div><div class="qa-err" role="alert" data-err></div>' +
      '<div class="qa-foot">' + (del ? '<button type="button" class="btn danger" data-del>' + esc(delLabel) + '</button>' : alt ? '<button type="button" class="btn' + (alt.danger ? ' danger' : '') + '" data-alt>' + esc(alt.label) + '</button>' : '') +
      '<button type="button" class="btn primary" data-save>' + esc(saveLabel || (isNew ? 'Add' : 'Save changes')) + '</button></div>',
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
    if (typeof f.quiet === 'function' ? f.quiet(v) : f.quiet) return '';                                          // kept and saved, drawn by another field (the rounds of core/phone-rec-form.js)
    if (f.type === 'mount') return '<div class="pss-f pss-mt" data-mt="' + f.key + '"></div>';
    const val = v[f.key], id = 'pss_' + f.key;
    const phT = (typeof f.placeholder === 'function' ? f.placeholder(v) : f.placeholder) || (f.type === 'money' ? '₹0' : f.type === 'num' || f.type === 'int' ? '0' : f.type === 'text' || !f.type ? 'Type here' : '');   // an empty row still looks like a box to type in
    const ph = phT ? ' placeholder="' + esc(phT) + '"' : '';
    const rowLab = '<label class="pss-rl" for="' + id + '">' + esc(lbl(f)) + '</label>';   // #28: forms read as one list of rows, the label outside on the left
    let inner, row = false;
    if (f.type === 'chips' && isList(f)) {
      const list = optsOf(f), cur = list.find(o => (o.value === '' ? val == null || val === '' : val != null && String(o.value) === String(val)));
      const can = list.length || f.newCat || f.custom;
      row = true;
      inner = rowLab + '<button type="button" id="' + id + '" class="pss-dd' + (cur ? '' : can ? ' warn' : ' none') + '" data-ddk="' + f.key + '" aria-haspopup="true"' + (!can ? ' disabled' : '') + '>' +
        (cur ? badgeOf(f, cur) : '') + '<span class="v">' + esc(cur ? cur.label : can ? (f.pickText || 'Pick one') : (f.empty || 'Nothing to pick yet')) + '</span>' + (can ? '<svg class="c" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>' : '') + '</button>';
    } else if (f.type === 'chips' && (typeof f.seg === 'function' ? f.seg(v) : f.seg)) {                       // a few short choices in one bar
      inner = '<div class="tseg pss-seg" role="radiogroup" aria-label="' + esc(lbl(f)) + '">' + optsOf(f).map(o => '<button type="button" role="radio" data-fk="' + f.key + '" data-fv="' + esc(o.value) + '" aria-checked="' + (val != null && String(o.value) === String(val)) + '">' + esc(o.label) + '</button>').join('') + '</div>';
    } else if (f.type === 'chips') {
      const list = optsOf(f);
      inner = '<div class="qa-cap">' + esc(f.label) + '</div><div class="ph-wrap" role="group" aria-label="' + esc(f.label) + '">' +
        list.map(o => '<button type="button" class="pchip' + (o.sug ? ' sug' : '') + '" data-fk="' + f.key + '" data-fv="' + esc(o.value) + '" aria-pressed="' + (o.value === '' ? val == null || val === '' : val != null && String(o.value) === String(val)) + '">' +
          (o.emoji ? '<span class="e">' + o.emoji + '</span>' : '') + '<span>' + esc(o.label) + '</span></button>').join('') +
        (f.newCat ? '<button type="button" class="pchip ghost" data-newcat="' + f.key + '">+ New</button>' : '') +
        (!list.length && !f.newCat ? '<span class="hint">' + esc(f.empty || 'Nothing to pick yet.') + '</span>' : '') + '</div>';
    } else if (f.type === 'check') {
      inner = '<button type="button" class="pss-sw" role="switch" data-sw="' + f.key + '" aria-checked="' + !!Number(val) + '"><span>' + esc(lbl(f)) + '</span><i></i></button>';
    } else if (f.type === 'date') {
      row = true;
      inner = rowLab + App.dateInput(' id="' + id + '" data-fi="' + f.key + '"', val || '').replace('inputmode="numeric"', 'inputmode="none"').replace('placeholder="dd-mm-yyyy"', 'placeholder="' + esc(f.placeholder || 'Pick a date') + '"');
    } else if (f.type === 'month') {
      row = true;
      inner = rowLab + '<input type="month" id="' + id + '" data-fi="' + f.key + '"' + (val ? '' : ' class="mt"') + ' value="' + esc(val || '') + '"><span class="pss-mph" aria-hidden="true"><i>Pick a month</i></span>';   // an empty month box says so, in place of the phone's dashes
    } else if (f.type === 'custom') {                                // a field that draws itself (an event's Shared trip, p99)
      inner = f.html(v);
    } else if (f.type === 'dayrule') {
      inner = '<div class="qa-cap">' + esc(f.label) + '</div><div data-drhost="' + f.key + '"></div>';
    } else {
      const t = f.type === 'email' ? 'email' : f.type === 'pin' ? 'password' : 'text';
      const im = f.inputmode ? ' inputmode="' + f.inputmode + '"' : f.type === 'money' || f.type === 'num' ? ' inputmode="decimal"' : f.type === 'int' || f.type === 'pin' ? ' inputmode="numeric"' : f.type === 'email' ? ' inputmode="email"' : '';
      row = true;
      inner = rowLab + '<input type="' + t + '" id="' + id + '" data-fi="' + f.key + '"' + im + ph + ' autocomplete="off"' + (f.maxlength ? ' maxlength="' + f.maxlength + '"' : '') +
        (f.autofocus && isNew ? ' autofocus' : '') + (f.type === 'money' ? ' data-money' : '') + (f.unit ? ' class="pss-un"' : '') + ' value="' + esc(val == null ? '' : f.type === 'money' && val !== '' ? App.groupINR(val) : val) + '">' + (f.unit ? '<span class="pss-u" aria-hidden="true">' + esc(f.unit) + '</span>' : '');
    }
    const hint = typeof f.hint === 'function' ? f.hint(v) : f.hint || (f.type === 'check' && f.text ? esc(f.text) : '');   // what a switch is for is behind its (i) too (owner, 25 Dec 2026)          // a function: a live line, redrawn as you type
    const live = typeof f.hint === 'function';
    if (live || hint) {                                              // (i) by the label; the hint shows as a bubble when tapped (core.js App.hintBtn)
      const ib = App.hintBtn(lbl(f), !hint);
      const rl = /(<label class="pss-rl"[^>]*>[^<]*<\/label>)/;
      if (rl.test(inner)) inner = inner.replace(rl, '<span class="hi-lw">$1' + ib + '</span>');   // beside the label, not in it: a tap on it must not light up the box
      else if (f.type === 'check') { const l = '<span>' + esc(lbl(f)) + '</span>';   // a switch: its name and the (i), then the switch
        inner = '<div class="pss-swr"><label for="' + id + '">' + l + '</label>' + ib + inner.replace(l, '').replace('role="switch"', 'role="switch" id="' + id + '" aria-label="' + esc(lbl(f)) + '"') + '</div>'; }
      else if (inner.includes('<!--i-->')) inner = inner.replace('<!--i-->', ib);   // a field that draws itself and says where
      else if (/class="qa-cap">/.test(inner)) inner = inner.replace(/(class="qa-cap">[^<]*)/, '$1' + ib);
      else inner = '<div class="qa-cap hi-cap">' + esc(lbl(f)) + ib + '</div>' + inner;   // a field that draws itself: never a button inside a button
    }
    return '<div class="pss-f' + (row ? ' pss-row' : f.half ? ' half' : '') + (f.cls ? ' ' + f.cls : '') + '">' + inner + (live ? '<div class="hint hi-src" data-hk="' + f.key + '">' + (hint || '') + '</div>' : hint ? '<div class="hint hi-src">' + hint + '</div>' : '') + '</div>';
  };
  let drawn = '';                                                    // which fields are on screen (some show only for what's typed)
  const draw = () => {
    let sec = null;
    drawn = shown().map(f => f.key).join();
    ff.innerHTML = shown().map(f => { let h = ''; if (f.sec && f.sec !== sec) { sec = f.sec; h = '<div class="pss-sec">' + esc(sec) + '</div>'; } return h + fieldHtml(f); }).join('');
    draw.head = drawHead;
    ff.querySelectorAll('[data-drhost]').forEach(h => { const k = h.dataset.drhost; App.dayRule.mount(h, v[k] || 1, c => { v[k] = c; }); });
    shown().filter(f => f.type === 'mount').forEach(f => f.mount(ff.querySelector('[data-mt="' + f.key + '"]'), v, draw));   // a field that keeps itself up to date; draw: when its pick brings other fields
    App.hintWire(ff); App.fitMail(ff);
    drawHead();
  };
  draw(); setTimeout(() => App.fitMail(ff), 60);   // again once the sheet is open and has its width
  const byKey = k => fields.find(f => f.key === k);
  ff.addEventListener('input', e => { const k = e.target.dataset.fi; if (!k) return; err.textContent = ''; if (e.target.type === 'email') App.fitMail(ff); const f = byKey(k); v[k] = f.type === 'date' ? App.toIso(e.target.value) : e.target.value; if (f.type === 'month') e.target.classList.toggle('mt', !e.target.value); if (f.type === 'pin') { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 8); v[k] = e.target.value; } drawHead();
    fields.filter(f => f.follow === k && f.onFollow).forEach(f => { const was = v[f.key]; f.onFollow(v); const n = was !== v[f.key] && ff.querySelector('[data-ddk="' + f.key + '"] .v'); if (n) { const o = optsOf(f).find(x => String(x.value) === String(v[f.key])); n.textContent = o ? o.label : ''; } });   // a list that goes by what is typed in another field (an event's Kind by its name)
    ff.querySelectorAll('[data-hk]').forEach(n => { const g = byKey(n.dataset.hk); if (g && typeof g.hint === 'function') { n.innerHTML = g.hint(v) || ''; const b = n.parentElement.querySelector('[data-hint-btn]'); if (b) b.hidden = !n.innerHTML.trim(); } });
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
    err.textContent = '';                                            // what was missing may be what was just picked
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
  const closeList = () => { if (menu) { menu.remove(); menu = null; } ff.querySelectorAll('[data-ddk].open').forEach(x => x.classList.remove('open')); };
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
    menu.innerHTML = '<div class="qa-ddh' + (f.custom ? ' pss-wide' : '') + '">' + esc(lbl(f)) + '</div>' + (list.length > 8 || f.custom ? '<input type="search" class="qa-ddq" data-lsearch placeholder="' + esc(f.custom ? 'Search or type a ' + (typeof f.custom === 'function' ? f.custom(v) : f.custom) + ' name' : 'Search ' + lbl(f).toLowerCase()) + '" autocomplete="off">' : '') + '<div data-litems>' + body + '</div>';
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
      if (f.type === 'mount') continue;                              // only a way of drawing
      let x = v[f.key];
      if (f.type === 'money' || f.type === 'num' || f.type === 'int') {
        const n = App.amt(x);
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
      else if (f.type === 'chips') { if (x === '' || x == null) { if (f.required) return f.empty && !optsOf(f).length ? f.empty : 'Pick ' + f.label.toLowerCase(); x = f.ref ? null : ''; } }
      else { x = String(x == null ? '' : x).trim(); if (!x && f.required) return f.label + ' is required'; }
      out[f.key] = x;
    }
    return out;
  };
  let busy = false;
  d.ready = () => !busy && typeof collect() !== 'string';             // nothing it asks for is missing (core/phone-helper.js)
  const setBusy = on => { busy = on; d.querySelectorAll('.qa-foot .btn').forEach(b => { b.disabled = on; }); };
  d.querySelector('[data-save]').onclick = async () => {
    if (busy) return;
    const b = collect();
    const say = t => { err.textContent = t; if (t && err.scrollIntoView) err.scrollIntoView({ block: 'nearest' }); };
    if (typeof b === 'string') return say(b);
    err.textContent = ''; setBusy(true);
    try { const msg = await save(b, v); d.close2(); App.toast(msg || 'Saved'); App.refresh(); }
    catch (ex) { say(ex.message); setBusy(false); }
  };
  const ab = d.querySelector('[data-alt]');
  if (ab) ab.onclick = () => { if (busy) return; d.close2(); alt.run(); };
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
const openSetup = ({ table, what, row, fields, defaults, params = {}, after, delMessage, name, afterDel, head, title, prep, saveLabel, alt, noDel }) => {   // prep(b): the row to send, from the form's values
  const isNew = !row, start = isNew ? Object.assign({}, defaults ? defaults() : {}) : row;
  if (isNew && App.features.stop(table, start)) return null;        // past the free limit of an Ahead item (core/features.js)
  return editSheet({
    title: title || (isNew ? 'New ' + what : 'Edit ' + what), isNew, head, saveLabel, alt, fields: isNew ? fields.filter(f => f.key !== 'active') : fields,
    values: start,
    save: async b => {
      const body = prep ? prep(b) : b;
      const saved = isNew ? await setup.add(table, Object.assign({}, params, body)) : await setup.put(table, row.id, body);
      return (after && (await after(saved, isNew, b))) || (isNew ? 'Added' : 'Saved');
    },
    del: isNew || noDel ? null : { title: 'Delete ' + ((name && name(row)) || 'this ' + what) + '?', message: delMessage || 'This is removed.', run: async () => { const m = await setup.del(table, row.id); if (afterDel) afterDel(m); return m; } },
  });
};
const activeField = text => ({ key: 'active', label: 'Shown in lists', type: 'check', text: text || 'Turn off to hide it without losing its history' });
const inUseMsg = 'If it is already used somewhere, it is hidden instead, so old entries keep it.';

/* ---------- banks and cards (#16): the Bank list (type one that is not there), the Card list, and a card drawn in its look ---------- */
const bankOpts = v => { const all = App.BANKS || [];
  const list = all.filter(b => (b.kind === 'wallet') === (v.kind === 'wallet'));   // a wallet: only wallets (owner, 25 Dec 2026); one saved with a bank keeps it, optsOf shows it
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
  return '<div class="lk-card' + (v.kind === 'wallet' ? ' wal' : v.kind === 'cash' ? ' csh' : v.kind === 'bank' ? ' bnk' : '') + (lk.light ? ' lt' : '') + (lk.edge ? ' edge' : '') + '" style="' + App.cardStyle(lk) + '">' +
    '<span class="lk-bk">' + esc(lk.bankShort || k[1].toUpperCase()) + '</span>' + (lk.metal ? '<span class="lk-mt">metal</span>' : '') +
    '<span class="lk-cn">' + esc(lk.card || v.name || k[1]) + '</span>' + (isCard || v.kind === 'bank' ? '<span class="lk-chip"></span>' : '') +
    (v.kind !== 'cash' ? '<span class="lk-num">' + (isCard ? '•••• •••• •••• ' : '•••• ') + esc(l4 || '••••') + '</span>' : '') +
    (isCard && String(v.name_on_card || '').trim() ? '<span class="lk-hn">' + esc(String(v.name_on_card).trim().toUpperCase()) + '</span>' : '') +
    (lk.net ? '<i class="lk-nw">' + esc(lk.net) + '</i>' : '') + '</div>';
};

/* ---------- p104: debit cards on a bank account (or a wallet) ----------
   Each card: its last 4, whose it is, and old ones a renewal took over (kept so their old texts still find the account).
   A spend on a card always posts to its account (the server makes sure); a text naming its digits finds it too.
   On a credit card (accounts review, 2A) the same list holds its add-on cards and its old numbers: a card replaced with
   a new number takes the new one as its own, and the old one stays as an old card for the texts it still gets. */
const dcOf = id => (App.opt.debit_cards || []).filter(c => String(c.account_id) === String(id));
const acctOf = id => (App.opt.accounts || []).find(a => String(a.id) === String(id)) || null;
const dayShort = iso => { const t = App.date(iso); return String(iso).slice(0, 4) === App.today().slice(0, 4) ? t.replace(/ \d{4}$/, '') : t; };
/* who a new card on account `a` is for: the account's owner, else me; an add-on on a credit card: someone else */
const dcHolder = a => {
  const me = (App.me() || {}).id || '';
  if (a && a.kind === 'card') { const o = pick('people').find(p => String(p.id) !== String(a.owner_id || me)); return o ? o.id : ''; }
  return (a && a.owner_id) || me;
};
/* a new card for `pid` probably replaces their one card already on the account (a renewal); none when they have 0 or 2+ */
const dcGuess = (acctId, pid) => { const mine = dcOf(acctId).filter(c => !c.old && pid && String(c.person_id) === String(pid)); return mine.length === 1 ? mine[0].id : ''; };
/* what they are for, behind the (i) by the heading */
const dcHint = v => { const cards = dcOf(v.id), credit = v.kind === 'card', old = cards.some(c => c.old) ? ' Texts with an old card’s digits still come here.' : '';
  return (credit ? 'Add-on cards and the old number after a replacement. Texts with these digits go to this card, with “By” set to the holder.'
    : cards.length ? 'Spends on these cards come out of this account. Bank texts that name a card go here, with “By” set to its holder.'
      : 'Add the debit cards on this account (each holder’s, a virtual one). Bank texts that name a card then go here, with “By” set to its holder.') + old; };
const dcHtml = v => {
  const cards = dcOf(v.id), credit = v.kind === 'card';
  const row = c => {
    const by = cards.find(x => x.replaces === c.id);
    const sub = c.old ? (by ? 'Replaced by ••' + by.last4 : credit ? 'Old number' : 'Not in use') : c.used ? 'Last used ' + dayShort(c.used) : 'Not used yet';
    const who = c.old ? '<span class="dc-old">Old</span>' : c.person_id ? '<span class="who">' + App.face(c.person_id, 'pss-b') + '<span>' + esc(personName(c.person_id)) + '</span></span>' : '<span class="who none">Whose card?</span>';
    return '<button type="button" class="dc-r' + (c.old ? ' old' : '') + '" data-cu="_cards" data-dc="' + c.id + '">' + App.ico('card') +
      '<span class="nm"><b>' + (credit ? (c.old ? 'Card' : 'Add-on') : 'Debit') + ' ••' + esc(c.last4) + '</b><small>' + esc(sub) + '</small></span>' + who + I.right + '</button>';
  };
  if (credit) return '<div class="dc-box"><div class="qa-cap">Other cards on this account</div>' +
    cards.map(row).join('') + '<button type="button" class="dc-add" data-cu="_cards" data-dc="new">+ Add an add-on or a new number</button></div>';
  return '<div class="dc-box"><div class="qa-cap">Debit cards on this account</div>' +
    cards.map(row).join('') + '<button type="button" class="dc-add" data-cu="_cards" data-dc="new">+ Add a debit card</button></div>';
};
const dcClick = async (b, v) => {
  const id = b.dataset.dc, c = id === 'new' ? null : dcOf(v.id).find(x => String(x.id) === id);
  if (id !== 'new' && !c) return;
  await App.debitCardSheet(acctOf(v.id) || v, c);
  const now = acctOf(v.id);
  if (now) v.last4 = now.last4 || '';                                // a new number became the card's own: the form shows it (and saves it)
};
/* add or change one debit card (or a credit card's add-on or old number); resolves when the sheet closes (the account
   form redraws its list) */
App.debitCardSheet = (acct, card) => new Promise(done => {
  const credit = acct.kind === 'card', main = String(acct.last4 || '').trim();
  const isNew = !card, actives = dcOf(acct.id).filter(c => !c.old && (!card || c.id !== card.id));
  const people = () => pick('people', card && card.person_id).map(p => ({ value: p.id, label: p.name }));
  const fields = [
    { key: '_on', label: 'On account', type: 'custom', html: () => '<div class="dc-on"><span>On ' + (credit ? 'card' : 'account') + '</span><b>' + esc(acct.name) + (main ? ' ••' + esc(main) : '') + '</b></div>' },
    { key: 'last4', label: 'Card ends in', type: 'text', inputmode: 'numeric', maxlength: 4, required: true, autofocus: true, placeholder: '1234' },
    { key: 'person_id', label: 'Whose card', type: 'chips', options: people, show: v => v.replaces !== 'main', hint: 'Spends on this card are set to “By” this person. You can still change one.',
      onPick: v => { if (isNew && !credit && !v._rpSet) v.replaces = dcGuess(acct.id, v.person_id); } },
    { key: 'replaces', label: credit ? 'Is it a new number for this card?' : 'Is it a new card for an old one?', type: 'chips', show: () => isNew && (actives.length > 0 || (credit && !!main)),
      options: () => [{ value: '', label: credit ? 'No, an add-on card' : 'No, an extra card' }].concat(credit && main ? [{ value: 'main', label: 'Replaces ••' + main }] : [], actives.map(c => ({ value: c.id, label: 'Replaces ••' + c.last4 }))),
      onPick: v => { v._rpSet = true; },
      hint: credit ? 'A card replaced after a loss or a renewal often has a new number. The old one is kept as an old card, so its earlier texts still find this card.'
        : 'A renewed or lost card often comes with a new number. The old one is kept as an old card, so its earlier texts still find this account.' },
    { key: 'old', label: 'Old card', type: 'check', text: 'Replaced or no longer used. Its old texts still find this ' + (credit ? 'card.' : 'account.'), show: () => !isNew },
  ];
  const holder = isNew ? dcHolder(acct) : card.person_id;
  const values = isNew ? { person_id: holder, replaces: credit ? '' : dcGuess(acct.id, holder) } : Object.assign({}, card);
  const d = editSheet({
    title: isNew ? (credit ? 'Add a card' : 'Add a debit card') : (card.old ? 'Old card' : credit ? 'Add-on card' : 'Debit card') + ' ••' + card.last4, isNew, fields: short('cards', fields), values,
    head: v => small(bigCard(Object.assign({}, acct, { name: acct.name + (credit ? '' : ' · debit'), last4: String(v.last4 || '').trim() }), undefined)),
    save: async b => {
      const l4 = String(b.last4 || '').trim(), pid = b.person_id === '' || b.person_id == null ? null : Number(b.person_id);
      if (!/^\d{4}$/.test(l4)) throw new Error('Type the last 4 digits of the card');
      if (isNew && credit && b.replaces === 'main') {                 // the card's own number changed: the old one stays for its texts
        await setup.put('accounts', acct.id, { last4: l4 });
        if (/^\d{4}$/.test(main) && main !== l4) { try { await setup.add('debit_cards', { account_id: acct.id, last4: main, person_id: acct.owner_id || null, old: 1 }); } catch (e) { /* kept already */ } }
        return '••' + l4 + ' is its number now. Texts with ••' + main + ' still find it';
      }
      if (isNew) {
        const rp = b.replaces ? actives.find(c => String(c.id) === String(b.replaces)) : null;
        await setup.add('debit_cards', { account_id: acct.id, last4: l4, person_id: pid, replaces: rp ? rp.id : null });
        return 'Added ••' + l4 + (rp ? '. ••' + rp.last4 + ' is now an old card' : '');
      }
      await setup.put('debit_cards', card.id, { last4: l4, person_id: pid, old: b.old ? 1 : 0 });
      return 'Saved';
    },
    del: isNew ? null : {
      title: 'Delete ••' + card.last4 + '?',
      message: (card.used ? 'Its spends stay on ' + acct.name + '; they just won’t show the card. ' : '') + 'A text with ••' + card.last4 + ' will ask which ' + (credit ? 'card' : 'account') + ' again. To keep it matching, mark it as an old card instead.',
      run: () => setup.del('debit_cards', card.id),
    },
  });
  const c2 = d.close2;
  d.close2 = () => { c2(); done(); };
});

/* the card form's due-day line: when the bill falls due, from the statement day and the due day */
const nth = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const dueLine = v => {
  const sd = Number(v.statement_day), dd = Number(v.due_day);
  if (!(dd >= 1 && dd <= 31)) return 'The day of the month the bill must be paid by (the payment due date on the statement). Home shows the bill a week before.';
  if (!(sd >= 1 && sd <= 31)) return 'Pay by the ' + nth(dd) + '. Add the statement day too, so the app knows which bill it is.';
  return 'Statement on the ' + nth(sd) + ', pay by the ' + nth(dd) + (dd > sd ? ' of the same month' : ' of the next month') + '. Home shows the bill a week before.';
};

/* ---------- accounts review (Dec 2026): joint accounts (3A), what a card owes (1A), closing an account (4A) ---------- */
const JOINT = 'Joint (shared)';
/* a new account starts as yours, cash as joint, until an owner is picked; a typed amount moves to the field now shown */
const acctKindPicked = v => {
  const b = !v.id && /^(bank|card|wallet)$/.test(v.kind) && (App.BANKS || []).find(x => x.name === v.provider);   // a bank is not in the wallets' list, nor a wallet in the banks'
  if (b && (b.kind === 'wallet') !== (v.kind === 'wallet')) v.provider = '';
  if (!v.id && !v._own) v.owner_id = v.kind === 'cash' ? null : ((App.me() || {}).id || null);
  if (v.kind === 'card' && (v._owed == null || v._owed === '') && v.opening_balance != null && v.opening_balance !== '') { v._owed = v.opening_balance; v.opening_balance = ''; }
  if (v.kind !== 'card' && (v.opening_balance == null || v.opening_balance === '') && v._owed != null && v._owed !== '') { v.opening_balance = v._owed; v._owed = ''; }
};
/* the form's values for one account (a card: what it owes, the balance's other sign) and the row to save from them */
const acctIn = a => (a && a.kind === 'card' ? Object.assign({}, a, { _owed: Number(a.opening_balance) ? -Number(a.opening_balance) : 0 }) : a);
const acctOut = b => {
  const o = Object.assign({}, b);
  if (o.kind === 'card' && Object.prototype.hasOwnProperty.call(o, '_owed')) o.opening_balance = o._owed === '' || o._owed == null ? 0 : -Number(o._owed);
  Object.keys(o).forEach(k => { if (k[0] === '_') delete o[k]; });
  return o;
};
/* ---------- field sets ---------- */
const F = {
  people: () => [
    { key: 'name', label: 'Name', type: 'text', required: true, autofocus: true, placeholder: 'Name' },
    { key: 'relation', label: 'Relation', type: 'chips', options: v => RELATIONS.filter(r => r !== 'Self' || v.relation === 'Self' || !selfTaken(v)).map(r => ({ value: r, label: r })) },
    { key: 'email', label: 'Google account', type: 'email', placeholder: 'name@gmail.com', hint: 'The Gmail address this person signs in with, so the app knows who is adding an entry.' },
    { key: 'earns', label: 'Earns', type: 'check', text: 'Has an income of their own' },
    { key: '_inv', label: 'Invite them to the app', type: 'check', text: 'Lets this Google account into the family and opens your share menu with the download link',
      show: v => !!(App.family && App.family.code) && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v.email || '').trim()) && !v.joined && !isMe(v) },
    activeField('Turn off to hide them without losing their history'),
  ],
  accounts: () => [
    { key: 'name', label: 'Name', type: 'text', required: true, autofocus: true, placeholder: v => ({ card: 'Credit card', cash: 'Cash', wallet: 'Wallet' }[v.kind] || 'Savings account') },
    { key: 'kind', label: 'Kind', type: 'chips', required: true, options: () => opts(ACCT_KINDS), onPick: acctKindPicked },
    { key: 'provider', label: v => (v.kind === 'wallet' ? 'Wallet' : v.kind === 'card' ? 'Bank (card issuer)' : 'Bank'), type: 'chips', list: true, custom: v => (v.kind === 'wallet' ? 'wallet' : 'bank'), pickText: 'Pick or type', show: v => v.kind !== 'cash',
      options: v => bankOpts(v), onPick: v => { const c = App.cardById && App.cardById(v.card_look); if (c && c.bank) { const b = App.bankOf(v.provider, '', 'card'); if (b && b.id !== c.bank) v.card_look = ''; } } },
    { key: 'card_look', label: 'Card', type: 'chips', list: true, show: v => v.kind === 'card', options: v => cardOpts(v), hint: 'Found from the name and bank. Pick it if it guessed wrong, or a finish for a card not in the list.' },
    { key: 'network', label: 'Network', type: 'chips', show: v => v.kind === 'card', options: () => (App.NETWORKS || []).map(([k, l]) => ({ value: k, label: l })) },
    { key: 'last4', label: v => (v.kind === 'card' ? 'Last 4 digits' : 'Account ends in'), type: 'int', half: true, maxlength: 4, asText: true, show: v => v.kind === 'bank' || v.kind === 'card' },
    { key: 'name_on_card', label: 'Name on card', type: 'text', half: true, maxlength: 26, placeholder: 'Optional', show: v => v.kind === 'card' },
    { key: 'owner_id', label: 'Owner', type: 'chips', ref: true, options: v => [{ value: '', label: JOINT }].concat(peopleOf('owner_id')(v)), onPick: v => { v._own = 1; },   // 3A: joint = no owner
      hint: 'Joint: anyone in the family pays from it and can close it off each month.' },
    { key: '_cards', label: 'Debit cards', type: 'custom', show: v => !!v.id && /^(bank|wallet|card)$/.test(v.kind) && v.kind === (acctOf(v.id) || {}).kind, html: dcHtml, hint: dcHint, click: dcClick },   // p104; a credit card's add-ons and old numbers (2A); not while its kind is being changed
    { key: 'opening_balance', label: 'Opening balance', type: 'money', half: true, placeholder: '0', show: v => v.kind !== 'card' },
    // 1A: a credit card's starting point is what is owed on it (kept as a minus balance); in credit, a minus
    { key: '_owed', label: 'Owed on it now', type: 'money', half: true, placeholder: '0', show: v => v.kind === 'card', hint: 'What you owe on the card on the “As of” day. Spends after that day are added to it.' },
    { key: 'opening_date', label: 'As of', type: 'date', half: true },
    { key: '_owedTip', type: 'custom', show: v => v.kind === 'card', html: () => '<div class="hint ac-tip">The total due the card app shows today. In credit? Put a minus in front.</div>' },
    { key: 'credit_limit', label: 'Card limit', type: 'money', show: v => v.kind === 'card', placeholder: '0' },
    { key: 'statement_day', label: 'Statement day', type: 'int', half: true, maxlength: 2, placeholder: 'e.g. 18', show: v => v.kind === 'card', hint: 'The day of the month the statement is made (printed on it). The card is closed off on this day.' },
    { key: 'due_day', label: 'Due day', type: 'int', half: true, maxlength: 2, placeholder: 'e.g. 5', show: v => v.kind === 'card', hint: dueLine },
    activeField(),                                                  // only while closing is switched off (core/phone-acct-close.js)
  ],
  categories: () => [
    { key: 'name', label: 'Category', type: 'text', required: true, autofocus: true, placeholder: v => ({ income: 'Salary', savings: 'SIP', loan: 'Home loan EMI', transfer: 'Card bill' })[v.type] || 'Groceries' },
    { key: 'type', label: 'Type', type: 'chips', required: true, options: () => opts(TYPES) },
    { key: 'budget', label: 'Monthly budget', type: 'money', placeholder: '0', show: v => v.type !== 'expense' || !(App.budgets && App.budgets.on()), hint: 'What you expect to spend, receive or put in a month.' },   // spending: its own sheet when auto budgets are on (core/phone-budgets.js)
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
    // fixed or floating (core/phone-loan-close.js): what closing early may cost, said on the Close sheet
    { key: 'rate_type', label: 'Rate is', type: 'chips', options: () => opts([['floating', 'Floating'], ['fixed', 'Fixed']]), sec: 'Loan',
      show: v => v.kind !== 'gold' && !!(App.loanClose && App.loanClose.on()), hint: 'As on your loan papers. A floating-rate loan taken for yourself can’t be charged for closing early (RBI rule).' },
    { key: 'start_date', label: 'Start date', type: 'date', required: true, sec: 'Loan', hint: 'Actual loan start date from bank. Tenure calculates from this.' },
    { key: 'repay', label: 'Paying', type: 'chips', options: () => opts(REPAY), sec: 'Repayment', hint: '<ul class="bl"><li><b>Interest only:</b> the interest each month (or more, if you choose to pay more).</li><li><b>Principal at the end:</b> no EMIs. The principal is paid in one go with the last interest, as with most gold loans.</li></ul>' },
    { key: 'interest_until', label: 'Interest only until', type: 'month', sec: 'Repayment', show: v => v.repay === 'interest', hint: 'The last month of interest only; the full EMI starts the month after. Leave empty if there is no end yet.' },
    { key: 'interest_until', label: 'Principal due in', type: 'month', sec: 'Repayment', show: v => v.repay === 'bullet', hint: 'The month the principal left is paid, with the last interest (for 12 months from a November start: next November). Empty: the tenure.' },
    { key: 'pay_monthly', label: 'I pay each month', type: 'money', sec: 'Repayment', show: v => v.repay === 'interest' || v.repay === 'bullet', placeholder: 'just the interest', hint: 'Anything above the interest brings the principal down, so the next month’s interest is a little less.' },
    { key: 'emi_day', label: 'Payment day', type: 'int', sec: 'Repayment', placeholder: '1', show: v => v.repay === 'bullet', hint: 'The day of the month you pay the interest/EMI.' },
    { key: 'emi_start', label: 'First EMI month', type: 'month', half: true, sec: 'EMI', show: v => v.repay !== 'bullet', hint: 'Usually the month after the start date. The start date’s own month counts as the month after.' },
    { key: 'emi_day', label: 'EMI day', type: 'int', half: true, sec: 'EMI', placeholder: '5', show: v => v.repay !== 'bullet' },
    { key: 'emi_amount', label: 'EMI (0 = calculate)', type: 'money', sec: 'EMI', show: v => v.repay !== 'bullet', placeholder: '0', hint: 'Leave at 0 and it is worked out from the amount, rate and tenure.' },
    { key: 'disbursal', label: 'Releases', type: 'chips', options: () => opts(DISB), sec: 'Releases', hint: 'For a flat under construction pick <b>In stages</b>, then add the stages on the loan screen. Until the first EMI month you pay only pre-EMI interest.' },
    { key: 'prepay_plan', label: 'Prepay plan', type: 'chips', options: () => opts(PREPAY), sec: 'Prepayments' },
    { key: 'prepay_amount', label: 'Prepay ₹', type: 'money', sec: 'Prepayments', show: v => !!v.prepay_plan && v.prepay_plan !== 'none' },
    { key: 'track_from', label: 'Tracking from', type: 'date', sec: 'Already running?', hint: 'For on-going loans running before this app, the date you start entering its payments here, and below what the bank statement said you still owed on that date. Leave both empty for a new loan.' },
    { key: 'track_balance', label: 'Balance then', type: 'money', sec: 'Already running?' },
    Object.assign(activeField(), { sec: 'Already running?' }),
  ],
  /* money borrowed from family or friends (#20): a loan with no bank, no interest and no EMIs */
  borrow: () => [
    { key: 'name', label: 'From (who lent it)', type: 'text', required: true, autofocus: true, placeholder: 'Name', sec: 'Borrowed' },
    { key: 'borrower_id', label: 'Borrower', type: 'chips', ref: true, options: peopleOf('borrower_id'), sec: 'Borrowed' },
    { key: 'principal', label: 'Amount', type: 'money', required: true, half: true, sec: 'Borrowed' },
    { key: 'start_date', label: 'Borrowed on', type: 'date', required: true, half: true, sec: 'Borrowed' },
    { key: 'account_id', label: 'Came into', type: 'chips', ref: true, sec: 'Borrowed',
      options: v => [{ value: '', label: 'Not into an account' }].concat(pick('accounts', v.account_id, a => a.kind !== 'card').map(a => ({ value: a.id, label: a.name }))),
      hint: 'The money is added to that account but is not income. Pick “Not into an account” if they paid someone for you.' },
    { key: 'give_back', label: 'Plan', type: 'chips', sec: 'Giving back', options: () => opts([['whenever', 'Whenever possible'], ['monthly', 'A fixed amount each month'], ['by_date', 'All by a date']]),
      hint: 'No interest and no EMIs. A monthly amount or a date puts it in the next-12-months plan, whenever possible leaves it out.' },
    { key: 'pay_monthly', label: 'Each month', type: 'money', half: true, sec: 'Giving back', show: v => v.give_back === 'monthly' },
    { key: 'emi_day', label: 'On day', type: 'int', half: true, maxlength: 2, placeholder: '1', sec: 'Giving back', show: v => v.give_back === 'monthly' },
    { key: 'back_by', label: v => (v.give_back === 'by_date' ? 'Give back by' : 'Hope to give back by'), type: 'month', sec: 'Giving back', show: v => v.give_back !== 'monthly',
      placeholder: 'Optional' },
    { key: 'given_before', label: 'Given back so far', type: 'money', placeholder: '0', sec: 'Already running?', hint: 'For money borrowed before you started using RuPeace. What you have repaid until now.' },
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
    { key: 'monthly_target', label: 'Monthly target', type: 'money', placeholder: '0', hint: 'What you plan to invest each month.' },
    { key: 'maturity_date', label: 'Maturity', type: 'date' },
    activeField(),
  ],
  values: () => [
    { key: 'date', label: 'Date', type: 'date', required: true, half: true },
    { key: 'value', label: 'Value', type: 'money', required: true, half: true, autofocus: true, placeholder: 'Worth then' },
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
    // no Loan payment for a new one: a loan sets up its own payments, on its screen (core/loan-pay.js); a row that is one already keeps it
    { key: 'type', label: 'Type', type: 'chips', required: true, options: v => opts(TYPES.filter(t => (t[0] === 'loan' ? !!v && v.type === 'loan' : App.have.type(t[0], v && v.type)))), onPick: v => {   // Savings needs a place, Transfer a second account (core/phone-have.js)
      catFit(v);
      if (v.type !== 'transfer') v.to_account_id = null;
    } },
    F.catField('category_id', true),
    { key: 'name', label: 'Name', type: 'text', required: true, placeholder: 'What it is called' },
    { key: 'amount', label: 'Amount', type: 'money', required: true },
    { key: 'person_id', label: v => (v.type === 'income' ? 'Got by' : 'Paid by'), type: 'chips', ref: true, options: byOf('person_id'), onPick: v => {   // their own accounts only: a shared one, or one they own
      const a = (App.opt.accounts || []).find(x => x.id === v.account_id); if (a && a.owner_id && v.person_id && String(a.owner_id) !== String(v.person_id)) v.account_id = null;
    } },
    { key: 'for_id', label: 'Paid for', type: 'chips', ref: true, show: v => (v.type || 'expense') === 'expense', options: v => [{ value: '', label: 'Family', emoji: App.familyIco() }].concat(peopleOf('for_id')(v)) },
    { key: 'method', label: 'Paid via', type: 'chips', list: true, options: v => App.have.methods(v && v.method).map(m => ({ value: m, label: m })), onPick: v => {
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
    { key: 'end_month', label: 'End month', type: 'month', sec: 'When', hint: 'Leave empty if end date is not planned.' },
    Object.assign(activeField('Turn off to disable entry, without deleting'), { sec: 'When' }),
  ],
  planned: () => [
    { key: 'month', label: 'Month', type: 'month', required: true },
    { key: 'type', label: 'Type', type: 'chips', required: true, options: () => opts(TYPES.filter(t => t[0] !== 'transfer')), onPick: catFit },
    F.catField(),
    { key: 'description', label: 'Description', type: 'text', placeholder: 'What it is for' },
    { key: 'amount', label: 'Amount', type: 'money', required: true },
    { key: 'person_id', label: v => (v.type === 'income' ? 'Got by' : 'Paid by'), type: 'chips', ref: true, options: byOf('person_id') },
  ],
};
/* last 4 stays text (keeps leading zeros) */
const short = (what, list) => (App.ringForm ? App.ringForm.fields(what, list) : list), small = html => (App.ringForm ? App.ringForm.head(html) : html);   // the forms with round buttons (core/phone-ring-forms.js)
const fixLast4 = fields => fields.map(f => (f.asText ? Object.assign({}, f, { type: 'text', inputmode: 'numeric' }) : f));
/* p106: a new account from somewhere else (a wallet a bank message named): the usual form, filled in; after(row) once saved */
App.newAccount = (preset, after) => openSetup({ table: 'accounts', what: preset && preset.kind === 'wallet' ? 'wallet' : 'account', row: null, fields: short('accounts', fixLast4(F.accounts())), name: x => x.name, head: v => small(bigCard(v, 0)),
  defaults: () => Object.assign({ kind: 'bank', opening_date: App.today() }, preset || {}),
  after: async saved => { await App.loadOptions(); const row = (saved && (saved.row || saved)) || null; if (after) setTimeout(() => after(row), 0); } });

/* ---------- recurring: when does it next come round? ---------- */
const nextDue = App.nextDue = rec => {
  if (rec.active === 0) return null;
  const today = App.today(), cur = thisMonth(), start = rec.start_month || cur, step = rec.frequency === 'quarterly' ? 3 : rec.frequency === 'yearly' ? 12 : 1;
  for (let k = 0; k < 40; k++) {
    const m = App.addMonths(cur, k);
    if (m < start) continue;
    if (rec.end_month && m > rec.end_month) return null;
    if (App.monthsBetween(start, m) % step) continue;
    const day = App.dayRule.dayIn(rec.day, Number(m.slice(0, 4)), Number(m.slice(5, 7)));
    const iso = m + '-' + String(day).padStart(2, '0');
    if (iso >= today) return iso;
  }
  return null;
};

/* ================= screens ================= */
const S = {};

/* ---------- hub ---------- */
/* Family Setup's page is gone: its three pages (Family, Accounts and cards, Categories and budgets) are rounds right on
   Account under "Family" (core/phone-family.js). An old link to it opens Account. */
S.hub = async () => { App.swap('#/account'); };
/* people and times, for Family, Account and Backup */
const isMe = p => { const me = App.me && App.me(); return !!(me && p && p.id != null && me.id === p.id); };
/** somebody else is already the Self of this family, so nobody new is offered it */
const selfTaken = v => ((App.opt && App.opt.people) || []).some(p => p.relation === 'Self' && p.active !== 0 && String(p.id) !== String(v.id));
const okMail = m => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(m || '').trim());
const ago = iso => { const m = Math.max(0, (Date.now() - new Date(iso).getTime()) / 60000);
  return !isFinite(m) ? '' : m < 2 ? 'now' : m < 60 ? Math.round(m) + ' min' : m < 48 * 60 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d'; };

/* ---------- Accounts and cards: drawn like bank cards ---------- */
S.accounts = async el => {
  const [{ rows }, led] = await settled([App.api.get('/api/setup/accounts'), App.api.get('/api/ledger?' + App.qs(monthRange()))]);
  const AC = App.acctClose && App.acctClose.on() ? App.acctClose : null;   // closing one, and a closed one (core/phone-acct-close.js)
  const bal = {}; ((led && led.balances) || []).forEach(a => { bal[a.id] = a.balance; });
  const card = a => {
    const k = ACCT_KINDS.find(x => x[0] === a.kind) || ACCT_KINDS[0], b = bal[a.id] || 0, isCard = a.kind === 'card';
    const owed = isCard ? Math.max(0, -b) : 0, lim = Number(a.credit_limit) || 0;
    const lk = App.cardLook ? App.cardLook(a) : null;                // the card's own look (#16)
    return '<button type="button" class="pss-bc' + (a.kind === 'wallet' ? ' wal' : a.kind === 'cash' ? ' csh' : a.kind === 'bank' ? ' bnk' : '') + (a.active === 0 ? ' off' : '') + (lk && lk.light && a.active !== 0 ? ' lt' : '') + (lk && lk.edge ? ' edge' : '') + '" style="' + (a.active === 0 || !lk ? '--g:var(' + (a.active === 0 ? '--pss-off' : '--pss-' + a.kind) + ')' : App.cardStyle(lk)) + '" data-id="' + a.id + '" aria-label="' + esc(a.name + ', ' + k[1]) + '">' +
      '<div class="top"><span>' + (lk && lk.bankShort ? '<b class="bk">' + esc(lk.bankShort) + '</b> · ' + esc(lk.card || k[1]) : k[2] + ' ' + esc(k[1]) + (a.provider ? ' · ' + esc(a.provider) : '')) + '</span>' +
        (lk && lk.net ? '<i class="nw">' + esc(lk.net) + '</i>' : isCard ? '<span class="chipi" aria-hidden="true"></span>' : '') + '</div>' +   // the chip is for cards only, as on Home
      '<div class="mid"><div class="k">' + (isCard ? (owed ? 'Card bill due' : b > 0 ? 'In credit' : 'Nothing due') : 'Balance') + '</div><div class="v">' + App.inr(isCard ? (owed || b) : b) + '</div>' +
        (isCard && lim ? '<div class="lim"><i style="width:' + Math.min(100, owed / lim * 100).toFixed(1) + '%"></i></div><div class="limt">Limit ' + App.money(lim) + ' · ' + App.money(Math.max(0, lim - owed)) + ' free</div>' : '') + '</div>' +
      '<div class="bot"><div><div class="nm">' + esc(a.name) + '</div><div class="ow">' + esc(personName(a.owner_id) || (a.kind === 'cash' ? 'Household' : 'Joint')) + (a.active !== 0 ? '' : AC ? AC.tag(a) : ' · hidden') + '</div></div>' +
        (a.last4 ? '<span class="l4">•••• ' + esc(a.last4) + '</span>' : '') + '</div></button>';
  };
  const KORD = { cash: 0, bank: 1, wallet: 2, card: 3 };                // the same order as Home: cash, banks, wallets, cards (#28)
  const byKind = (x, y) => (KORD[x.kind] ?? 1) - (KORD[y.kind] ?? 1);
  const kq = qp('k'), mine = a => (kq === 'card' ? a.kind === 'card' : kq === 'bank' ? a.kind !== 'card' : true);   // ?k=bank / ?k=card: one kind only
  const act = rows.filter(a => a.active !== 0 && mine(a)).sort(byKind), hid = rows.filter(a => a.active === 0 && mine(a)).sort(byKind);
  const all = rows.filter(a => a.active !== 0);                       // the three totals count every account, also where one kind is shown: never a 0 that is not true
  const cash = all.filter(a => a.kind !== 'card').reduce((s, a) => s + (bal[a.id] || 0), 0);
  const due = all.filter(a => a.kind === 'card').reduce((s, a) => s + Math.max(0, -(bal[a.id] || 0)), 0);
  el.innerHTML = top(kq === 'card' ? 'Credit cards' : kq === 'bank' ? 'Bank accounts and cash' : 'Accounts and cards', '#/account', plusBtn(kq === 'card' ? 'a credit card' : 'an account or card')) +
    (act.length ? '<div class="ph-sum"><div><div class="k">Bank and cash</div><div class="v">' + App.money(cash) + '</div></div><div><div class="k">Cards due</div><div class="v' + (due ? ' neg' : '') + '">' + App.money(due) + '</div></div><div><div class="k">Accounts</div><div class="v">' + all.length + '</div></div></div>' +
      '<div class="pss-cards">' + act.map(card).join('') + '</div>' : '<div class="ph-card ph-empty">' + (kq === 'card' ? 'No credit cards yet.' : kq === 'bank' ? 'No bank accounts yet.' : 'Add your bank accounts, credit cards and cash. In an entry, "Account / card" picks from these.') + '</div>') +
    (hid.length ? '<details class="pss-hid"><summary>' + (AC ? 'Closed' : 'Hidden') + ' · ' + plural(hid.length, 'account') + '</summary><div class="pss-cards">' + hid.map(card).join('') + '</div></details>' : '');
  const open = async a => {
    if (a && a.active === 0 && AC) return AC.shut(a);
    const F1 = AC && a ? await AC.form(a, F.accounts()).catch(App.fail) : { fields: F.accounts() }; if (!F1) return;
    openSetup({ table: 'accounts', what: a && a.kind === 'card' ? 'card' : 'account', row: acctIn(a), fields: short('accounts', fixLast4(F1.fields)), name: x => x.name, head: v => small(bigCard(v, bal[v.id])),
      defaults: () => ({ kind: kq === 'card' ? 'card' : 'bank', opening_date: App.today(), owner_id: (App.me() || {}).id || null }), prep: acctOut,
      alt: F1.alt, noDel: F1.noDel, delMessage: (a ? a.name : '') + ' is removed. ' + inUseMsg });
  };
  el.addEventListener('click', e => { if (e.target.closest('[data-new]')) return open(null); const b = e.target.closest('[data-id]'); if (b) open(rows.find(x => String(x.id) === b.dataset.id)); });
  const go = App.ps.openAcct, one = go && rows.find(x => String(x.id) === String(go)); App.ps.openAcct = null; if (one) setTimeout(() => { if (el.isConnected) open(one); }, 60);   // sent here for one account (core/phone-alerts.js)
};

/* ---------- Categories: the month's budget and Auto budgets, then one kind at a time (owner's pick C, 27 Dec 2026):
   a ring for each one with a budget or something this month, a small round for the rest; the + in the bottom bar adds one */
const CAT_TABS = [['expense', 'Spending'], ['income', 'Money in'], ['savings', 'Savings'], ['loan', 'Loans'], ['transfer', 'Transfers']];
let catAt = { t: 'expense', more: false, y: 0 };                       // the tab open now, the common ones unfolded, how far down: kept while on the page
window.addEventListener('hashchange', () => { if (!/[?&]s=categories\b/.test(location.hash)) catAt = { t: 'expense', more: false, y: 0 }; });
/* only the categories scroll, under the tabs (owner, 27 Dec 2026); too little room for that (a very short screen, very big letters): the whole page does, as before */
const catScroll = (el, sec) => {
  let set = false;
  const fit = () => {
    if (!el.isConnected || !sec.isConnected || (set && document.querySelector('dialog[open], html.kb'))) return;   // a pop-up's keyboard makes the screen short for a moment: nothing changes behind it
    const at = x => x.getBoundingClientRect().top + window.scrollY;
    el.style.setProperty('--ct', Math.max(0, Math.round(at(el))) + 'px');
    el.classList.toggle('pss-fix', window.innerHeight - at(sec) >= 290);
    if (!set) { set = true; sec.scrollTop = catAt.y; }
  };
  sec.onscroll = () => { catAt.y = sec.scrollTop; sec.classList.toggle('sc', sec.scrollTop > 2); };
  // the page is drawn before it is on the screen: placed once it is, and again when what stands above the tabs grows or shrinks. Those parts are watched, never the
  // page itself: fit() changes the page's own height, so watching that set it off again ("ResizeObserver loop…", 27 Dec 2026)
  if (window.ResizeObserver) { const ro = new ResizeObserver(fit); for (let x = sec.previousElementSibling; x; x = x.previousElementSibling) ro.observe(x); } else setTimeout(fit, 0);
  const onSize = () => { if (el.isConnected && sec.isConnected) fit(); else window.removeEventListener('resize', onSize); };
  window.addEventListener('resize', onSize);
};
const ring = (pct, pic) => { const C = 2 * Math.PI * 35, p = Math.max(0, Math.min(1, pct)); return '<span class="pss-ring"><svg viewBox="0 0 78 78" aria-hidden="true"><circle class="bg" cx="39" cy="39" r="35"/>' + (p > 0 ? '<circle class="fg" cx="39" cy="39" r="35" stroke-dasharray="' + (p * C).toFixed(1) + ' ' + C.toFixed(1) + '"/>' : '') + '</svg><span class="e">' + pic + '</span></span>'; };
S.categories = async el => {
  const [{ rows }, led, B] = await settled([App.api.get('/api/setup/categories'), App.api.get('/api/ledger?' + App.qs(monthRange())), App.budgets ? App.budgets.load() : null]);
  const bc = c => (B && B.cats[c.id]) || null;                           // its auto budget (p107)
  rows.forEach(c => { const x = bc(c); if (x) c.budget = x.amt; });     // this month's budget, auto or typed in (openBudget saves the typed one, b.own)
  const got = {}; ((led && led.entries) || []).forEach(e => { if (e.status === 'done' && e.category_id) got[e.category_id] = (got[e.category_id] || 0) + e.amount; });
  const mon = new Date(thisMonth() + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long' });
  const exp = rows.filter(c => c.type === 'expense' && c.active !== 0), planTot = exp.reduce((s, c) => s + (c.budget || 0), 0), spentTot = exp.reduce((s, c) => s + (got[c.id] || 0), 0);
  // one category (owner's pick 2026-12-22): its picture in a ring that fills as the budget is used, and what is left or over
  const catTile = c => {
    const a = got[c.id] || 0, b = c.budget || 0, isIn = c.type === 'income', k = v => kfmt(Math.round(v)).replace(/ /g, '\u00a0');
    const cls = b > 0 && a > b && !isIn ? ' over' : isIn && b && a >= b ? ' good' : '';
    const line = !b ? (a ? k(a) + ({ income: ' in', savings: ' put in', loan: ' paid', transfer: ' moved' }[c.type] || ' spent') : 'No budget')
      : isIn ? (a >= b ? 'All in' : k(b - a) + ' to come') : a > b ? k(a - b) + ' over' : k(b - a) + ' left';
    return '<button type="button" class="pss-rg' + cls + (c.active === 0 ? ' off' : '') + '" data-id="' + c.id + '">' + ring(b ? a / b : 0, App.iconFor(c.name, c.type)) + '<b>' + esc(c.name) + '</b><small>' + line + '</small></button>';
  };
  const rings = list => '<div class="pss-rings">' + list.map(catTile).join('') + '</div>';
  const round = (attr, pic, name, cls) => '<button type="button" ' + attr + '><span class="o' + (cls || '') + '">' + pic + '</span><b>' + esc(name) + '</b></button>';
  const tabs = CAT_TABS.filter(([t]) => t !== 'transfer' || rows.some(c => c.type === t));   // transfers: only a family that has such a category
  if (!tabs.some(([t]) => t === catAt.t)) catAt.t = 'expense';
  const su = !!qp('su');                                               // a setup step: spending only
  const group = t => {
    const all = rows.filter(c => c.type === t), act = all.filter(c => c.active !== 0), hid = all.filter(c => c.active === 0);
    const tracked = act.filter(c => c.budget > 0 || got[c.id]), rest = act.filter(c => !(c.budget > 0 || got[c.id]));
    const have = new Set(all.map(c => c.name.toLowerCase())), sug = t === 'expense' ? SUGGEST.expense.filter(n => !have.has(n.toLowerCase())) : [];
    return (su ? cap(esc(TYPE_GROUP[t])) : '') + '<div class="ph-card pss-ct">' + (tracked.length ? rings(tracked) : '') +
      (rest.length || !act.length ? '<div class="pss-q4">' + (rest.map(c => round('data-id="' + c.id + '"', App.iconFor(c.name, c.type), c.name)).join('') || round('data-newcat="' + t + '"', '<i>+</i>', 'New', ' d')) + '</div>' : '') +   // New only where there is none yet: the + in the bottom bar adds one of the kind that is open
      (sug.length ? '<details class="pss-more" data-more' + (catAt.more ? ' open' : '') + '><summary><span>Common ones to add</span><em>' + sug.length + '</em></summary><div class="pss-q4">' +
        sug.map(n => round('data-sugcat="' + esc(n) + '"', App.iconFor(n, 'expense'), n, ' d')).join('') + '</div></details>' : '') + '</div>' +
      (hid.length ? '<details class="pss-hid"><summary>Hidden · ' + plural(hid.length, 'category') + '</summary><div class="ph-card">' + rings(hid) + '</div></details>' : '');
  };
  const at = () => (su ? 'expense' : catAt.t);
  el.innerHTML = top('Categories', '#/account', plusBtn('a category'), 'Typing a new one while adding an entry makes it here too. Spending budgets feed Next 12 months.') +
    (planTot || spentTot ? '<section class="ph-hero"><div class="lbl"><span>' + (planTot ? mon + ' budget' : 'Spent in ' + mon) + '</span></div>' +
      '<div class="big">' + App.inr(Math.round(planTot ? Math.abs(planTot - spentTot) : spentTot)) + (planTot ? '<small>' + (spentTot > planTot ? 'over' : 'left') + '</small>' : '') + '</div>' +
      '<div class="note" style="margin:0;font-size:14px">' + (planTot ? App.inr(Math.round(spentTot)) + ' spent of ' + App.inr(Math.round(planTot)) : 'No monthly budgets set yet') + '</div>' +
      (planTot ? '<div class="ph-bar" style="background:rgba(255,255,255,.2);margin:14px 0 0"><i style="width:' + Math.min(100, spentTot / planTot * 100).toFixed(1) + '%;background:#fff"></i></div>' : '') + '</section>' +
      (B ? App.budgets.row(B) : '') : '') +
    (su ? '' : '<div class="tseg pss-tabs" role="radiogroup" aria-label="Kind">' + tabs.map(([t, l]) => '<button type="button" role="radio" data-cattab="' + t + '" aria-checked="' + (t === at()) + '">' + l + '</button>').join('') + '</div>') +
    '<section data-catgroup>' + group(at()) + '</section>';
  App.hintWire(el);
  const sec = el.querySelector('[data-catgroup]');
  if (!su) catScroll(el, sec);
  const openFold = () => {
    const d = el.querySelector('[data-more]'); if (!d) return;
    d.ontoggle = () => {
      const now = d.open && !catAt.more; catAt.more = d.open;
      if (now && el.classList.contains('pss-fix')) sec.scrollBy({ top: d.getBoundingClientRect().top - sec.getBoundingClientRect().top - 10, behavior: 'smooth' });   // what just opened comes up into view
    };
  };
  openFold();
  const open = (c, type) => openSetup({ table: 'categories', what: 'category', row: c, fields: short('categories', F.categories()), name: x => x.name, defaults: () => ({ type: type || at() }), delMessage: (c ? c.name : '') + ' is removed. ' + inUseMsg,
    after: async (saved, isNew, b) => { if (b && CAT_TABS.some(([t]) => t === b.type)) catAt.t = b.type; } });   // saved as another kind: its tab opens, so it is seen
  const again = () => App.refresh();
  el.addEventListener('click', e => {
    if (e.target.closest('[data-budhow]')) return App.budgets.openHow(B, again);
    const tb = e.target.closest('[data-cattab]');
    if (tb) {
      if (tb.dataset.cattab === catAt.t) return;
      catAt.t = tb.dataset.cattab;
      el.querySelectorAll('[data-cattab]').forEach(x => x.setAttribute('aria-checked', String(x === tb)));
      sec.innerHTML = group(at()); sec.scrollTop = catAt.y = 0; return openFold();
    }
    if (e.target.closest('[data-new]')) return open(null);
    const n = e.target.closest('[data-newcat]'); if (n) return open(null, n.dataset.newcat);
    const sg = e.target.closest('[data-sugcat]');
    if (sg) { sg.disabled = true; App.ensureCategory(sg.dataset.sugcat, 'expense').then(id => { const c = (App.opt.categories || []).find(x => x.id === id); App.refresh(); if (c) open(c); }).catch(App.fail); return; }
    const b = e.target.closest('[data-id]'); if (!b) return;
    const c = rows.find(x => String(x.id) === b.dataset.id);
    if (c && c.type === 'expense' && B) App.budgets.open(c, B, { done: again,              // auto budgets (core/phone-budgets.js)
      edit: b => openSetup({ table: 'categories', what: 'category', row: Object.assign({}, c, { budget: b.own }), fields: short('categories', F.categories()), name: x => x.name, delMessage: c.name + ' is removed. ' + inUseMsg, after: async () => again() }),
      saveOwn: amt => setup.put('categories', c.id, { name: c.name, type: c.type, budget: amt, active: c.active }) });
    else open(c);
  });
};

/* ---------- Help (core/phone-guide.js, core/phone-helper.js) ---------- */
S.help = async el => { if (App.guide) App.guide.help(el, top); else el.innerHTML = top('Help', '#/account'); };
/* the app log and health reports (core/applog.js) */
S.notify = async el => {
  const t = top('Notifications', '#/account');
  if (App.notify && App.notify.able()) return App.notify.page(el, t);
  el.innerHTML = t + '<div class="ph-card al-list"><div class="al-row nt-none">Notifications need the RuPeace app 2.6.9 or later on an Android phone.</div></div>';
};
S.applog = async el => { const t = top('App log', '#/account'); if (App.applog) App.applog.page(el, t); else el.innerHTML = t; };

/* ---------- Look ---------- */
S.look = async el => {
  el.innerHTML = top('Look', '#/account') +
    '<div class="ph-card pss-look"><div class="hd"><div><h3>Theme</h3><small>Light, dark, or follow the phone setting. Saved on this device.</small></div></div>' + App.themeSeg() + '</div>' +
    '<section class="ph-hero"><div class="lbl"><span>Preview</span></div><div class="big">₹42,500</div><div class="note">Cards and lists follow the theme you pick.</div></section>';
};

/* ---------- any other Settings tab (added by another file with App.settingsTab), inside a Settings screen ---------- */
S.tab = async (el, id) => {
  const t = App.settingsTabs.find(x => x.id === id);
  el.innerHTML = top(t ? t.label : 'Family Setup', HUB) + '<div class="pss-tab" data-tab></div>';
  if (t) await t.render(el.querySelector('[data-tab]'));
  else el.querySelector('[data-tab]').innerHTML = '<div class="ph-card ph-empty">This part of Settings is not in this version.</div>';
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
    if (p.get('su')) { el.classList.add('pss-setup'); await App.ps.setupBar(el, p.get('su')); }
    el.addEventListener('click', e => { const b = e.target.closest('[data-back]'); if (b) { if (p.get('su')) { if (b.dataset.back) location.hash = b.dataset.back; return; } App.goBack(b.dataset.back); } });
  },
  after(el) { if (App.scene) App.scene.start(el); if (el.dataset.key !== lastKey) { lastKey = el.dataset.key; App.land(); } },
});

/* for the Settings screens in the other phone-*.js files */
App.ps = { F, bigCard, FREQ, HUB, I, LSTATUS, RELATIONS, S, SAV_ICON, ST, TYPES, TYPE_GROUP, ago, aheadRight, byOf, cap,
  catFit, editBtn, editSheet, hiddenBox, href, inUseMsg, isMe, listCard, nextDue, okMail, openSetup, peopleOf,
  personName, pick, plural, plusBtn, qp, row, savKindLabel, settled, setup, tagOf, thisMonth,
  top, typeLabel };
})();
