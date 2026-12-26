/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the app's line icons (App.ico, App.iconFor, App.iconKey, App.icoPath) and the colour a name gets (App.hue).
   Loaded right after core.js. google/test/sms_merchants.js reads ICONS and TYPE_ICON from here. */
(function () {
'use strict';
const App = window.App;

/* ---------- icons: one set of line icons (24px grid, drawn in currentColor) ---------- */
const ICO = {
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.8 16a5 5 0 0 1 6.4 0"/><circle cx="12" cy="19.3" r=".9"/>',
  drop: '<path d="M12 3c3.5 4.5 6 8 6 11a6 6 0 0 1-12 0c0-3 2.5-6.5 6-11z"/>',
  flame: '<path d="M12 3c.6 3 4.5 5 4.5 10a4.5 4.5 0 0 1-9 0c0-2.2 1-3.7 2.2-4.8.2 1.6.9 2.6 1.8 3.1C11.3 8.6 11.4 5.5 12 3z"/>',
  milk: '<path d="M9.5 3h5M10 3v3L8 9.5V20a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1V9.5L14 6V3"/><path d="M8 13h8"/>',
  broom: '<path d="M17 3l-4.5 8.5"/><path d="M8 11.5h7.5L17 21H6z"/><path d="M9.5 15.5 9 21M12 15.5V21M14.5 15.5l.5 5.5"/>',
  scissors: '<circle cx="6" cy="7" r="2.5"/><circle cx="6" cy="17" r="2.5"/><path d="M8.2 8.4 20 18M8.2 15.6 20 6"/>',
  shirt: '<path d="M8.5 3 3 6l2 4.5 2.5-1.2V21h9V9.3l2.5 1.2L21 6l-5.5-3c-.6 1.6-1.9 2.5-3.5 2.5S9.1 4.6 8.5 3z"/>',
  ticket: '<path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z"/><path d="M14.5 7v2M14.5 11v2M14.5 15v2"/>',
  dots: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
  back: '<path d="M9 13.5 4 8.5l5-5"/><path d="M4 8.5h10a6 6 0 0 1 0 12h-3"/>',
  coins: '<ellipse cx="12" cy="6" rx="7" ry="2.8"/><path d="M5 6v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8V6M5 12v6c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-6"/>',
  umbrella: '<path d="M3 12a9 9 0 0 1 18 0z"/><path d="M12 12v6.5a2 2 0 0 1-4 0"/>',
  shop: '<path d="M4 9h16l-1.5-5h-13z"/><path d="M5 9v11h14V9M10 20v-5.5h4V20"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  dumbbell: '<path d="M6.5 7.5v9M3.5 10v4M17.5 7.5v9M20.5 10v4M6.5 12h11"/>',
  parking: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M10 17V8h3a2.5 2.5 0 0 1 0 5h-3"/>',
  cup: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3.5c-.6 1 .6 1.8 0 3M12.5 3.5c-.6 1 .6 1.8 0 3"/>',
  bread: '<path d="M6 11.5A4 4 0 0 1 7 4h10a4 4 0 0 1 1 7.5V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z"/><path d="M10 9v1.5M14 9v1.5"/>',
  sparkle: '<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M18.5 14.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6c3.5 3.5 3.5 9.3 0 12.8M18.4 5.6c-3.5 3.5-3.5 9.3 0 12.8"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>', down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
  msg: '<path style="fill:currentColor;stroke:none" d="M3.5 2h17A2.5 2.5 0 0 1 23 4.5v10a2.5 2.5 0 0 1-2.5 2.5H10l-6 4.5V17h-.5A2.5 2.5 0 0 1 1 14.5v-10A2.5 2.5 0 0 1 3.5 2z"/><g style="fill:var(--page);stroke:none"><circle cx="7.5" cy="9.5" r="1.6"/><circle cx="12" cy="9.5" r="1.6"/><circle cx="16.5" cy="9.5" r="1.6"/></g>',   // an entry read from a bank text (core/phone.js SOURCES; owner's pick 21, 2026-12-19): a filled bubble, three dots
  paperplane: '<path d="M21.5 3 2.5 10.5l7 2.5 2.5 7z"/><path d="M21.5 3 9.5 13"/>',
  bomb: '<path d="M12 2l1.8 4.6 4.7-1.9-1.9 4.7L21.2 12l-4.6 1.8 1.9 4.7-4.7-1.9L12 21.2l-1.8-4.6-4.7 1.9 1.9-4.7L2.8 12l4.6-1.8-1.9-4.7 4.7 1.9z"/><circle cx="12" cy="12" r="2.5"/>',   // Bombs: the boom (approved 4)
  basket: '<path d="M4 10h16l-1.6 9.2a1 1 0 0 1-1 .8H6.6a1 1 0 0 1-1-.8z"/><path d="M8.5 10 12 4l3.5 6M9 14v3M12 14v3M15 14v3"/>',
  home: '<path d="M4 11 12 4l8 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
  book: '<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>',
  kid: '<circle cx="12" cy="13" r="7"/><path d="M9.5 12h.01M14.5 12h.01M10 16c1.2.8 2.8.8 4 0M12 6c0-1.5 1-2 2-2"/>',
  medical: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
  fuel: '<path d="M5 20V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v14M3.5 20h13M5 10h10"/><path d="m15 8 3 3v6a1.5 1.5 0 0 0 3 0v-7l-3-3"/>',
  food: '<path d="M7 3v8a2 2 0 0 0 2 2v8M11 3v8M7 7h4M17 3c-2 2-2.5 6 0 8v10"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 13h18"/>',
  laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 19h18"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  bank: '<path d="M3 21h18M4 10h16M12 3l8 5H4z"/><path d="M6 10v8M10 10v8M14 10v8M18 10v8"/>',
  shield: '<path d="M12 3 20 6v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  plane: '<path d="M10.5 13.5 4 15.5v-2l6.5-4V5a1.5 1.5 0 0 1 3 0v4.5l6.5 4v2l-6.5-2V18l2 1.5V21L12 20l-3.5 1v-1.5l2-1.5z"/>',
  bag: '<path d="M6 8h12l-1 12H7z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8C10 4 6.5 4.5 7.5 7.5M12 8c2-4 5.5-3.5 4.5-.5"/>',
  coin: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>',
  carrot: '<path d="M15.4 8.6c-1.6-1.6-4.2-1.4-5.6.4l-5.5 9.6c-.5.8.3 1.6 1.1 1.1l9.6-5.5c1.8-1.4 2-4 .4-5.6z"/><path d="M8.6 12.6l1.4 1.4M11 10l1 1M15.4 8.6 19 5M15.5 4c.2 2 .6 3.4 .6 3.4M20 8.5s-1.4-.4-3.4-.6"/>',
  tax: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M14.8 11l-4.6 6.5"/><circle cx="10.3" cy="11.6" r="1.1"/><circle cx="14.7" cy="16.9" r="1.1"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  money: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 9.5h.01M17.5 14.5h.01"/>',
  car: '<path d="M3 17v-4l2.2-5.2A1.5 1.5 0 0 1 6.6 7h10.8a1.5 1.5 0 0 1 1.4.8L21 13v4z"/><path d="M3 13h18"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/>',
  tool: '<path d="M14.5 5.5a4 4 0 0 0 4.9 4.9L10 19.8a2.1 2.1 0 0 1-3-3l9.4-9.4"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z"/>',
  paw: '<circle cx="7" cy="10" r="1.6"/><circle cx="11" cy="6.5" r="1.6"/><circle cx="15" cy="6.5" r="1.6"/><circle cx="18" cy="10" r="1.6"/><path d="M12.5 11c-3 0-5.5 4-5.5 6a2 2 0 0 0 2.5 2c1-.3 2-.5 3-.5s2 .2 3 .5a2 2 0 0 0 2.5-2c0-2-2.5-6-5.5-6z"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  scroll: '<path d="M8 4h11v13a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-1h11v1"/><path d="M10 8h6M10 12h6"/>',
  sofa: '<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3"/><path d="M3 12a1.5 1.5 0 0 1 3 0v2h12v-2a1.5 1.5 0 0 1 3 0v5H3zM5 17v2M19 17v2"/>',
  building: '<path d="M4 21V5l8-2v18M12 8l8 3v10M3 21h18M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
  piggy: '<g transform="translate(-.75 -.5)"><path d="M5 11.5a6 5 0 0 1 10.5-3.3H18l1 2h1.5v4H19l-1.5 2v2.3h-2.2V17h-5v1.5H8.1V16A5 5 0 0 1 5 11.5z"/><path d="M14.5 11h.01"/></g>',   // nudged so it sits in the middle of its square
  repeat: '<path d="M4 9h13l-3-3M20 15H7l3 3"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  card: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h3"/>',
  wallet: '<path d="M4 7.5V18a2 2 0 0 0 2 2h13a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H6a2 2 0 0 1-2-1.5zM4 7.5A2 2 0 0 1 6 6h10"/><path d="M16 14h.01"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M3 20h18"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>',
  family: '<circle cx="8" cy="7" r="2.5"/><circle cx="16" cy="7" r="2.5"/><path d="M3.5 20v-3.5A4.5 4.5 0 0 1 8 12a4.5 4.5 0 0 1 4 2.4A4.5 4.5 0 0 1 16 12a4.5 4.5 0 0 1 4.5 4.5V20"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><path d="M7.5 7.5h.01"/>',
  ban: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  save: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2"/>',
  palette: '<path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.1-4-7.5-9-7.5z"/><path d="M7.5 11h.01M10 7h.01M15 7h.01"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  crane: '<path d="M6 21V5h12M6 5l3 4M18 5v4M16 9h4v3h-4zM4 21h6"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.2 11v5.5M13.8 11v5.5"/>',
  dot: '<circle cx="12" cy="12" r="3"/>',
};
/* App.ico(name, color): an inline line icon; color (optional) tints it, otherwise it takes the text colour */
App.ico = (name, color) => '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"' + (color ? ' style="--ic:' + color + '"' : '') + '>' + (ICO[name] || ICO.dot) + '</svg>';
/* the icon for a category, picked from its name (the same for every family). Words are matched from their start
   (\b), so "care" is not a car, "taxi" not a tax, "premium" not an EMI and "card" not a deposit. First match wins. */
const ICONS = [
  [/\bai\b|chatgpt|openai|claude|gemini|copilot/, 'sparkle'], [/\bmilk|dairy|\bcurd|paneer/, 'milk'], [/bakery|\bbread|\bcakes?\b|pastr|biscuit/, 'bread'],
  [/\btea\b|coffee|\bchai\b|\bcafe/, 'cup'], [/vegetable|veggie|\bveg\b|sabzi|sabji/, 'carrot'], [/grocer|supermarket|kirana|fruit/, 'basket'], [/credit card|\bcards?\b|\bcc bill/, 'card'],
  [/\bwater/, 'drop'], [/cooking gas|\bgas\b|\blpg\b|cylinder/, 'flame'], [/internet|wi-?fi|broadband|\bfib(er|re)/, 'wifi'],
  [/electric|\bpower\b|\beb\b|utilit|\bbills?\b/, 'bulb'], [/society|apartment/, 'building'], [/maint|repair|\bservic|upkeep|mechanic/, 'tool'],
  [/house ?help|\bmaids?\b|\bcook\b|\bdriver|nanny|\bhelp\b/, 'broom'], [/\brent/, 'home'],
  [/school|tuition|education|admission|\bbooks?\b|\bcourse|\bclass/, 'book'], [/\bkids?\b|\bchild|\bbaby|\btoys?\b/, 'kid'],
  [/medic|hospital|pharma|health|doctor|clinic|dental|\bmeds?\b/, 'medical'], [/\bfuel|petrol|diesel|\bcng\b/, 'fuel'],
  [/\beat|\bfood|restaurant|dining|swiggy|zomato|snack|\blunch|\bdinner|breakfast/, 'food'], [/\bmobile|\bphone|recharge|\bsim\b/, 'phone'],
  [/salary|payroll|\bwages?\b|stipend/, 'briefcase'], [/freelanc|\bclient|invoice|consult/, 'laptop'], [/business|\bshop\b|\bstore\b|\bsales?\b/, 'shop'],
  [/dividend/, 'trend'], [/\bstocks?\b|\bshares?\b|equity|trading/, 'chart'], [/\bsip\b|mutual|invest/, 'trend'], [/\bchit/, 'coins'],
  [/emergency|rainy day/, 'umbrella'], [/\bppf\b|\bepf\b|\bnps\b|pension|provident|sukanya/, 'bank'], [/\bfd\b|\brd\b|deposit/, 'bank'],
  [/\bemis?\b|\bloan|mortgage/, 'bank'], [/insur|premium/, 'shield'], [/travel|\btrip|flight|\btrain|hotel|holiday|vacation/, 'plane'],
  [/cloth|\bdress|apparel|laundry|dry ?clean|ironing/, 'shirt'], [/\bshop|amazon|flipkart|myntra|meesho/, 'bag'],
  [/subscri|netflix|\bprime\b|hotstar|\bott\b|spotify|youtube/, 'film'], [/movie|cinema|theat|entertain|outing|concert/, 'ticket'],
  [/\bgift|festival|diwali|pongal|birthday|wedding/, 'gift'], [/\bgold|jewel|silver/, 'coin'], [/refund|cashback|reimburs/, 'back'],
  [/\btax(es)?\b|\bgst\b|\btds\b|income ?tax|\bitr\b/, 'tax'], [/bank charge|penalt|late fee/, 'percent'], [/interest|bonus/, 'money'],
  [/\bcabs?\b|\btaxi|uber|\bola\b|\bauto\b|rapido|transport|\bmetro|\bbus\b|commute/, 'car'], [/parking|\btoll|fastag/, 'parking'],
  [/\bcars?\b|\bbikes?\b|vehicle|scooter/, 'car'], [/salon|parlou?r|haircut|grooming|personal care|\bspa\b|cosmetic/, 'scissors'],
  [/\bgym|fitness|\byoga|workout/, 'dumbbell'], [/sport|cricket|football|badminton|tennis|swim/, 'ball'], [/\bpets?\b|\bvet\b|\bdogs?\b/, 'paw'],
  [/charity|donat|temple|church|mosque|offering/, 'heart'], [/stamp|registration|legal|lawyer|\bbonds?\b/, 'scroll'],
  [/interior|furniture|decor|moving|appliance/, 'sofa'], [/\bhouse|\bhome|builder|\bflat\b/, 'building'], [/\bhobb|craft|painting|music/, 'palette'],
  [/\bmisc|sundry|^others?$/, 'dots'], [/\bsold\b|resale/, 'tag'],
];
const TYPE_ICON = { income: 'money', expense: 'receipt', savings: 'piggy', loan: 'bank', transfer: 'repeat' };
App.TYPE_ICON = TYPE_ICON;
const HUES = ['#7466d4', '#c77aa8', '#3fb58a', '#e0a24f', '#4e9fd1', '#9a7fd8', '#dd7272', '#3aaea3', '#e08a5a', '#6a8fe0'];
App.hue = s => { let h = 0; for (const ch of String(s || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return HUES[h % HUES.length]; };
/* the icon for a category / row name, tinted with that name's colour (rows set the same colour on their tile) */
App.iconKey = (name, type) => { const n = String(name || '').toLowerCase(); const hit = ICONS.find(([re]) => re.test(n)); return hit ? hit[1] : (TYPE_ICON[type] || 'dot'); };
App.familyIco = () => App.ico('home');                                  // "for the family" (core/cat-pics.js puts its picture here)
App.icoPath = key => ICO[key] || ICO.dot;                              // the raw drawing (Bank messages draws notification icons from it)
App.iconFor = (name, type) => { const n = String(name || '').toLowerCase(); const hit = ICONS.find(([re]) => re.test(n)); return App.ico(hit ? hit[1] : (TYPE_ICON[type] || 'dot'), App.hue(name)); };
})();
