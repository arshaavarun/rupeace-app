/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — how accounts and cards look (#16): a look made for each real card, recognised from the account's name and
   bank, and the bank's own colours for its accounts and for cards not in the list. Colours, finishes and simple
   patterns only, drawn in CSS: no logos or card artwork, and the bank / card / network are written as plain text.
   App.BANKS     the banks, small finance / payments banks, card issuers and wallets for the "Bank" list
   App.cardsOf(bankId)   that bank's known cards (for the "Card" list)
   App.cardLook(account) → { bg, ink, edge, metal, light, bank, bankShort, card, net, id }                       */
(() => {
  /* ---------- pattern helpers ---------- */
  const g = (a, b, deg) => 'linear-gradient(' + (deg || 135) + 'deg,' + a + ',' + b + ')';
  const g3 = (a, b, c, deg) => 'linear-gradient(' + (deg || 135) + 'deg,' + a + ',' + b + ',' + c + ')';
  const SHEEN = 'linear-gradient(118deg,rgba(255,255,255,0) 32%,rgba(255,255,255,.11) 46%,rgba(255,255,255,0) 60%)';
  const SHEEN_L = 'linear-gradient(118deg,rgba(255,255,255,0) 30%,rgba(255,255,255,.42) 47%,rgba(255,255,255,0) 62%)';
  const BRUSH = 'repeating-linear-gradient(90deg,rgba(255,255,255,.035) 0 1px,transparent 1px 3px)';
  const stripe = (deg, a, b, c) => 'linear-gradient(' + deg + 'deg,transparent ' + a + '%,' + c + ' ' + a + '% ' + b + '%,transparent ' + b + '%)';
  const dot = (x, y, r, c) => 'radial-gradient(circle at ' + x + ' ' + y + ',' + c + ' 0 ' + r + '%,transparent ' + (r + 1) + '%)';
  const band = c => 'linear-gradient(0deg,' + c + ' 0 5px,transparent 5px)';
  const split = (deg, a, at, b) => 'linear-gradient(' + deg + 'deg,' + a + ' 0 ' + at + '%,' + b + ' ' + at + '%)';
  const ripple = c => 'repeating-radial-gradient(circle at 100% 100%,' + c + ' 0 2px,transparent 2px 10px)';
  const dots = 'radial-gradient(rgba(255,255,255,.10) 1px,transparent 1.6px) 0 0/9px 9px';
  const L = (...layers) => layers.filter(Boolean).join(',');
  const metal = (a, b) => L(SHEEN, BRUSH, g(a, b));
  const lightMetal = (a, b) => L(SHEEN_L, BRUSH, g(a, b));

  /* ---------- banks: [id, name, short, look, match, kind] (kind: bank | issuer | wallet) ---------- */
  const B = (id, name, short, bg, match, kind, o) => Object.assign({ id, name, short, bg, match, kind: kind || 'bank' }, o || {});
  const BANKS = [
    B('sbi', 'State Bank of India', 'SBI', L(dot('84%', '88%', 18, 'rgba(110,205,255,.34)'), g('#2a6cc2', '#14386f')), /\b(sbi|state bank)\b/i),
    B('hdfc', 'HDFC Bank', 'HDFC', L(stripe(112, 87, 91, 'rgba(237,35,42,.95)'), g('#0d58a8', '#052b55')), /\bhdfc\b/i),
    B('icici', 'ICICI Bank', 'ICICI', L(dot('88%', '120%', 42, 'rgba(255,255,255,.16)'), g('#f5861f', '#9f2329')), /\bicici\b/i),
    B('axis', 'Axis Bank', 'AXIS', L(dot('90%', '110%', 38, 'rgba(255,255,255,.12)'), g('#ae1f5b', '#5e0c2f')), /\baxis\b/i, 'bank', { edge: '#d0213f' }),
    B('kotak', 'Kotak Mahindra Bank', 'KOTAK', split(118, '#e31c24', 52, '#0a3a7a'), /\bkotak\b|\b811\b/i),
    B('indusind', 'IndusInd Bank', 'INDUSIND', g('#8f2a2e', '#4a1214'), /\bindusind\b/i),
    B('yes', 'Yes Bank', 'YES BANK', L(stripe(120, 82, 86, 'rgba(230,40,50,.9)'), g('#1665c0', '#0a2f66')), /\byes ?bank\b/i),
    B('idfc', 'IDFC FIRST Bank', 'IDFC FIRST', g('#a3242d', '#5a0f15'), /\bidfc\b/i),
    B('federal', 'Federal Bank', 'FEDERAL', L(band('#f6b31b'), g('#0d5aa8', '#082f5f')), /\bfederal\b/i),
    B('rbl', 'RBL Bank', 'RBL', L(stripe(115, 78, 82, 'rgba(225,37,45,.9)'), g('#23418f', '#111f4a')), /\b(rbl|ratnakar)\b/i),
    B('au', 'AU Small Finance Bank', 'AU', g3('#f47b20', '#b03a6a', '#5d2275'), /\bau\b(?=\s*(small|sfb|bank|0101|lit|altura|vetta|zenith|ixigo))/i),
    B('bob', 'Bank of Baroda', 'BOB', L(dot('85%', '18%', 20, 'rgba(255,255,255,.14)'), g('#f26a2e', '#b53a12')), /\b(bob|bank of baroda|baroda)\b/i),
    B('pnb', 'Punjab National Bank', 'PNB', L(band('#f9b51b'), g('#a31545', '#5e0a26')), /\b(pnb|punjab national)\b/i),
    B('canara', 'Canara Bank', 'CANARA', L(band('#ffcb05'), g('#0a86c6', '#065a88')), /\bcanara\b/i),
    B('union', 'Union Bank of India', 'UNION', split(120, '#e31e24', 50, '#1f4e9d'), /\bunion bank\b|\bubi\b/i),
    B('iob', 'Indian Overseas Bank', 'IOB', g('#1559b3', '#0a3270'), /\b(iob|indian overseas)\b/i),
    B('indian', 'Indian Bank', 'INDIAN BANK', L(band('#f4b41a'), g('#1f4fa0', '#102c5e')), /\bindian bank\b/i),
    B('central', 'Central Bank of India', 'CENTRAL', g('#d71920', '#7d0d11'), /\bcentral bank\b|\bcbi\b/i),
    B('boi', 'Bank of India', 'BOI', L(band('#f37021'), g('#0f4a8f', '#082a55')), /\bboi\b|\bbank of india\b/i),   // after SBI, Union, Central
    B('uco', 'UCO Bank', 'UCO', L(band('#ffd200'), g('#1a4e9a', '#0d2c5c')), /\buco\b/i),
    B('bom', 'Bank of Maharashtra', 'MAHABANK', g('#0b5aa5', '#06335f'), /\b(bank of maharashtra|mahabank)\b/i),
    B('psb', 'Punjab & Sind Bank', 'P&SB', g('#178a4a', '#0b4f29'), /\b(punjab ?(&|and) ?sind|psb)\b/i),
    B('idbi', 'IDBI Bank', 'IDBI', L(band('#f58220'), g('#00836c', '#004b3e')), /\bidbi\b/i),
    B('sib', 'South Indian Bank', 'SIB', g('#c8102e', '#6f0718'), /\b(south indian bank|sib)\b/i),
    B('kvb', 'Karur Vysya Bank', 'KVB', g('#1f8a4c', '#0d4d29'), /\b(kvb|karur vysya)\b/i),
    B('cub', 'City Union Bank', 'CUB', g('#8c1d40', '#4c0c21'), /\b(cub|city union)\b/i),
    B('ktk', 'Karnataka Bank', 'KARNATAKA', g('#7a1f3d', '#3a0c1c'), /\bkarnataka bank\b/i),
    B('tmb', 'Tamilnad Mercantile Bank', 'TMB', g('#1d5fa8', '#0d3363'), /\b(tmb|tamilnad mercantile)\b/i),
    B('dcb', 'DCB Bank', 'DCB', g('#2b3e7a', '#141f40'), /\bdcb\b/i),
    B('bandhan', 'Bandhan Bank', 'BANDHAN', g('#e5352b', '#8f1b14'), /\bbandhan\b/i),
    B('csb', 'CSB Bank', 'CSB', g('#1b6fb5', '#0c3c66'), /\bcsb\b/i),
    B('dhan', 'Dhanlaxmi Bank', 'DHANLAXMI', g('#b31f2a', '#5f0e14'), /\bdhanla?xmi\b/i),
    B('jk', 'J&K Bank', 'J&K BANK', g('#0b4a9b', '#06295a'), /\b(j ?& ?k bank|jammu)\b/i),
    B('equitas', 'Equitas Small Finance Bank', 'EQUITAS', g('#f37b21', '#1f3f8a', 150), /\bequitas\b/i),
    B('ujjivan', 'Ujjivan Small Finance Bank', 'UJJIVAN', g('#5b2c83', '#2e1445'), /\bujjivan\b/i),
    B('jana', 'Jana Small Finance Bank', 'JANA', g('#0a6eb4', '#063f69'), /\bjana\b/i),
    B('suryoday', 'Suryoday Small Finance Bank', 'SURYODAY', g('#f6911e', '#b85d07'), /\bsuryoday\b/i),
    B('esaf', 'ESAF Small Finance Bank', 'ESAF', g('#109447', '#075227'), /\besaf\b/i),
    B('utkarsh', 'Utkarsh Small Finance Bank', 'UTKARSH', g('#7a2b8f', '#3d1348'), /\butkarsh\b/i),
    B('saraswat', 'Saraswat Bank', 'SARASWAT', g('#173f8a', '#0b214b'), /\bsaraswat\b/i),
    B('cosmos', 'Cosmos Bank', 'COSMOS', g('#1a4c9c', '#0c2758'), /\bcosmos\b/i),
    B('svc', 'SVC Bank', 'SVC', g('#0e6c55', '#063b2e'), /\bsvc\b/i),
    B('sc', 'Standard Chartered', 'STANCHART', L(stripe(118, 70, 76, 'rgba(56,210,0,.85)'), g('#0473ea', '#023b80')), /\b(standard chartered|stanchart|scb)\b/i),
    B('hsbc', 'HSBC', 'HSBC', L(split(135, 'rgba(219,0,17,.95)', 18, 'transparent'), g('#3b3f45', '#16181b')), /\bhsbc\b/i),
    B('dbs', 'DBS Bank', 'DBS', L(band('#e3001b'), g('#2a2d31', '#0f1012')), /\b(dbs|digibank)\b/i),
    B('citi', 'Citibank', 'CITI', g('#056dae', '#03406a'), /\bciti(bank)?\b/i),
    B('db', 'Deutsche Bank', 'DEUTSCHE', g('#0018a8', '#000d5c'), /\bdeutsche\b/i),
    B('amex', 'American Express', 'AMEX', L(SHEEN, g('#2f7dd1', '#0b4a8f')), /\b(amex|american express)\b/i, 'issuer'),
    B('sbm', 'SBM Bank India', 'SBM', g('#2a3e8c', '#141f48'), /\bsbm\b/i),
    B('ippb', 'India Post Payments Bank', 'IPPB', L(band('#ffcc00'), g('#d71920', '#7c0d11')), /\b(ippb|india post)\b/i),
    B('airtelpb', 'Airtel Payments Bank', 'AIRTEL', g('#e40000', '#8a0000'), /\bairtel payments?\b/i),
    B('paytmpb', 'Paytm Payments Bank', 'PAYTM', L(band('#00baf2'), g('#0f3d82', '#061e44')), /\bpaytm payments?\b/i),
    B('fino', 'Fino Payments Bank', 'FINO', g('#5b2a86', '#2c1242'), /\bfino\b/i),
    B('jio', 'Jio Payments Bank', 'JIO', g('#0f3cc9', '#06206e'), /\bjio\b/i),
    B('onecard', 'OneCard', 'ONECARD', metal('#3a3b40', '#0b0b0d'), /\bone ?card\b/i, 'issuer', { metal: 1 }),
    B('scapia', 'Scapia', 'SCAPIA', g3('#b4a7f5', '#7c6ae6', '#4c3db8'), /\bscapia\b/i, 'issuer'),
    B('slice', 'slice', 'SLICE', g('#7a3cf2', '#3a1592'), /\bslice\b/i, 'issuer'),
    B('uni', 'Uni', 'UNI', g('#f3f1ea', '#d9d5c9'), /\buni ?(card|pay)?\b(?! ?on)/i, 'issuer', { light: 1 }),
    B('jupiter', 'Jupiter', 'JUPITER', g('#ff7a45', '#c2410c'), /\bjupiter\b/i),
    B('fi', 'Fi Money', 'FI', g('#2e2e33', '#0d0d10'), /\bfi( money)?\b/i),
    B('niyo', 'Niyo', 'NIYO', g('#2362ff', '#0b2f99'), /\bniyo\b/i),
    // wallets (kind "wallet" accounts)
    B('paytm', 'Paytm', 'PAYTM', L(band('#00baf2'), g('#0f3d82', '#061e44')), /\bpaytm\b/i, 'wallet'),
    B('phonepe', 'PhonePe', 'PHONEPE', g('#6739b7', '#3b1d74'), /\bphone ?pe\b/i, 'wallet'),
    B('amazonpay', 'Amazon Pay', 'AMAZON PAY', L(band('#ff9900'), g('#33445a', '#121924')), /\bamazon ?pay\b/i, 'wallet'),
    B('mobikwik', 'MobiKwik', 'MOBIKWIK', g('#1a66d2', '#0c3a7d'), /\bmobikwik\b/i, 'wallet'),
    B('gpay', 'Google Pay', 'GPAY', g('#4c8bf5', '#1a4fb0'), /\b(gpay|google pay)\b/i, 'wallet'),
    B('cred', 'CRED', 'CRED', g('#2a2a2e', '#0b0b0d'), /\bcred\b/i, 'wallet'),
    B('sodexo', 'Pluxee (Sodexo)', 'PLUXEE', g('#1f2a8a', '#0e1450'), /\b(sodexo|pluxee)\b/i, 'wallet'),
    B('zeta', 'Zeta', 'ZETA', g('#5b3cc4', '#2d1a6e'), /\bzeta\b/i, 'wallet'),
  ];

  /* ---------- cards: [id, bank, name, look, match, network, extra]  (approximations of the common current design) ---------- */
  const DARK = { ink: '#1c1f23', light: 1 };
  const C = (id, bank, name, bg, match, net, o) => Object.assign({ id, bank, name, bg, match, net }, o || {});
  const CARDS = [
    // HDFC Bank
    C('hdfc-infinia', 'hdfc', 'Infinia', metal('#2a2b2f', '#0c0c0e'), /infinia/i, 'visa', { metal: 1, edge: '#8a6a2b' }),
    C('hdfc-dcb', 'hdfc', 'Diners Club Black', metal('#2d2e33', '#060607'), /diners.*black|dcb\b|black metal/i, 'diners', { metal: 1 }),
    C('hdfc-dcp', 'hdfc', 'Diners Club Privilege', L(SHEEN, g('#4a4d55', '#1e2024')), /diners.*privilege/i, 'diners'),
    C('hdfc-regalia-gold', 'hdfc', 'Regalia Gold', L(SHEEN, g3('#1d1f24', '#2b2a27', '#8a6a2b')), /regalia ?gold/i, 'mc'),
    C('hdfc-regalia', 'hdfc', 'Regalia', L(SHEEN, g('#6b7078', '#2a2d33')), /regalia/i, 'visa'),
    C('hdfc-millennia', 'hdfc', 'Millennia', L(dot('85%', '15%', 22, 'rgba(255,120,200,.28)'), dot('15%', '110%', 30, 'rgba(90,190,255,.22)'), g('#3a2b8f', '#141a4f')), /mil+en+ia/i, 'mc'),
    C('hdfc-moneyback', 'hdfc', 'MoneyBack+', L(dots, g('#1b8fb3', '#0b4d6b')), /money ?back/i, 'visa'),
    C('hdfc-freedom', 'hdfc', 'Freedom', g('#2ea36b', '#136b43'), /freedom/i, 'visa'),
    C('hdfc-swiggy', 'hdfc', 'Swiggy', L(dot('90%', '110%', 40, 'rgba(255,255,255,.14)'), g('#fc8019', '#c24e00')), /swiggy/i, 'mc'),
    C('hdfc-tataneu-inf', 'hdfc', 'Tata Neu Infinity', g3('#4b1f86', '#a0218c', '#e85a3b'), /neu.*infinity|infinity.*neu/i, 'rupay'),
    C('hdfc-tataneu', 'hdfc', 'Tata Neu Plus', g3('#5b2a86', '#b0277c', '#ee7a3a'), /tata ?neu|\bneu\b/i, 'rupay'),
    C('hdfc-indianoil', 'hdfc', 'IndianOil', L(band('#f37021'), g('#14407f', '#0a234a')), /indian ?oil|iocl/i, 'visa'),
    C('hdfc-marriott', 'hdfc', 'Marriott Bonvoy', L(SHEEN, g('#3b2a2a', '#120c0c')), /marriott|bonvoy/i, 'diners', { edge: '#b08d57' }),
    C('hdfc-irctc', 'hdfc', 'IRCTC', split(125, '#1d4f9c', 72, '#c8102e'), /irctc/i, 'rupay'),
    C('hdfc-6e', 'hdfc', 'IndiGo 6E Rewards', L(dots, g('#1a2fb0', '#0a1663')), /indigo|6e/i, 'mc'),
    C('hdfc-shoppers', 'hdfc', 'Shoppers Stop', g('#2b2b2b', '#000000'), /shoppers ?stop/i, 'visa'),
    C('hdfc-pixel', 'hdfc', 'PIXEL', g3('#00b4d8', '#7b2ff7', '#f72585'), /pixel/i, 'visa'),
    C('hdfc-biz', 'hdfc', 'Business', g('#25365e', '#0f172d'), /\bbiz\b|business/i, 'visa'),
    C('hdfc-uz', 'hdfc', 'UPI RuPay', L(dots, g('#0d58a8', '#052b55')), /rupay/i, 'rupay'),
    // SBI Card
    C('sbi-cashback', 'sbi', 'Cashback', L(dot('90%', '110%', 40, 'rgba(255,255,255,.12)'), g('#7b4fc9', '#3e1f7c')), /cash ?back/i, 'visa'),
    C('sbi-simplyclick', 'sbi', 'SimplyCLICK', L(stripe(125, 66, 70, 'rgba(255,255,255,.18)'), g('#17a3b8', '#0b5a78')), /simply ?click/i, 'visa'),
    C('sbi-simplysave', 'sbi', 'SimplySAVE', L(stripe(125, 66, 70, 'rgba(255,255,255,.18)'), g('#2f9b5a', '#155f37')), /simply ?save/i, 'visa'),
    C('sbi-prime', 'sbi', 'Prime', L(SHEEN, g('#2b2f6b', '#13153a')), /\bprime\b/i, 'visa', { edge: '#b48a3c' }),
    C('sbi-elite', 'sbi', 'Elite', L(SHEEN, g3('#141416', '#2a2620', '#a8843a')), /\belite\b/i, 'visa'),
    C('sbi-aurum', 'sbi', 'Aurum', metal('#2b2620', '#0c0b09'), /aurum/i, 'visa', { metal: 1, edge: '#c9a54f' }),
    C('sbi-bpcl', 'sbi', 'BPCL Octane', L(band('#ffcd00'), g('#1450a3', '#0a2b5c')), /bpcl|octane/i, 'visa'),
    C('sbi-irctc', 'sbi', 'IRCTC', split(125, '#14306b', 70, '#c8102e'), /irctc/i, 'rupay'),
    C('sbi-airindia', 'sbi', 'Air India', g('#d7182a', '#7a0b16'), /air ?india/i, 'visa'),
    C('sbi-miles', 'sbi', 'Miles', L(dots, g('#1c3b70', '#0b1a36')), /\bmiles\b/i, 'visa'),
    C('sbi-phonepe', 'sbi', 'PhonePe', g('#6739b7', '#3b1d74'), /phone ?pe/i, 'rupay'),
    C('sbi-paytm', 'sbi', 'Paytm', L(band('#00baf2'), g('#0f3d82', '#061e44')), /paytm/i, 'visa'),
    C('sbi-tata', 'sbi', 'Tata Card', g('#1c4f8c', '#0c2a52'), /\btata\b/i, 'visa'),
    C('sbi-reliance', 'sbi', 'Reliance', g('#1a3e8c', '#0b1f4d'), /reliance/i, 'visa'),
    // ICICI Bank
    C('icici-amazonpay', 'icici', 'Amazon Pay', g('#202226', '#060607'), /amazon/i, 'visa', { ink: '#d4d7dc' }),
    C('icici-sapphiro', 'icici', 'Sapphiro', L(SHEEN, g('#1f4e9c', '#0b2556')), /sapphiro/i, 'visa'),
    C('icici-rubyx', 'icici', 'Rubyx', L(SHEEN, g('#a3162e', '#4c0812')), /rubyx/i, 'mc'),
    C('icici-coral', 'icici', 'Coral', g('#d9473a', '#8e1f1c'), /coral/i, 'rupay'),
    C('icici-emeralde', 'icici', 'Emeralde', metal('#0f3b2e', '#04140f'), /emerald/i, 'visa', { metal: 1 }),
    C('icici-timesblack', 'icici', 'Times Black', metal('#26272b', '#050506'), /times ?black/i, 'visa', { metal: 1 }),
    C('icici-mmt', 'icici', 'MakeMyTrip', split(125, '#1c1c1f', 68, '#e3262f'), /make ?my ?trip|\bmmt\b/i, 'mc'),
    C('icici-hpcl', 'icici', 'HPCL Super Saver', L(band('#e31e24'), g('#0f4c9c', '#082a5a')), /hpcl/i, 'visa'),
    C('icici-platinum', 'icici', 'Platinum Chip', L(SHEEN, g('#8d949c', '#4a5058')), /platinum/i, 'visa'),
    C('icici-manchester', 'icici', 'Manchester United', g('#c8102e', '#6d0817'), /manchester/i, 'mc'),
    // Axis Bank
    C('axis-magnus', 'axis', 'Magnus', metal('#6e1236', '#2c0716'), /magnus/i, 'visa', { metal: 1, edge: '#d0213f' }),
    C('axis-reserve', 'axis', 'Reserve', metal('#2a2a2e', '#060607'), /reserve/i, 'visa', { metal: 1, edge: '#b8954b' }),
    C('axis-olympus', 'axis', 'Olympus', metal('#3a3c42', '#101113'), /olympus/i, 'visa', { metal: 1 }),
    C('axis-atlas', 'axis', 'Atlas', L(ripple('rgba(255,255,255,.05)'), g('#14485a', '#08212b')), /atlas/i, 'visa', { edge: '#d0213f' }),
    C('axis-horizon', 'axis', 'Horizon', L(stripe(160, 60, 62, 'rgba(255,255,255,.16)'), g('#1c2f5e', '#0b142c')), /horizon/i, 'visa'),
    C('axis-select', 'axis', 'Select', L(SHEEN, g('#7d1f43', '#3a0b1e')), /\bselect\b/i, 'visa', { edge: '#d0213f' }),
    C('axis-privilege', 'axis', 'Privilege', lightMetal('#d4d8dd', '#8e959d'), /privilege/i, 'visa', Object.assign({ edge: '#d0213f' }, DARK)),
    C('axis-flipkart', 'axis', 'Flipkart', L(band('#ffe11b'), g('#2874f0', '#123f8f')), /flipkart/i, 'visa'),
    C('axis-ace', 'axis', 'Ace', g('#3a3f47', '#15181c'), /\bace\b/i, 'visa', { edge: '#d0213f' }),
    C('axis-airtel', 'axis', 'Airtel', g('#e40000', '#8a0000'), /airtel/i, 'mc'),
    C('axis-myzone', 'axis', 'My Zone', split(125, '#1d1d20', 64, '#c8102e'), /my ?zone/i, 'visa'),
    C('axis-neo', 'axis', 'Neo', g('#5b2a86', '#26103d'), /\bneo\b/i, 'visa'),
    C('axis-indianoil', 'axis', 'IndianOil', L(band('#f37021'), g('#8a1b44', '#410a1f')), /indian ?oil|iocl/i, 'rupay'),
    C('axis-samsung', 'axis', 'Samsung', g('#1428a0', '#0a1556'), /samsung/i, 'visa'),
    C('axis-rewards', 'axis', 'Rewards', g('#97144d', '#4a0a26'), /rewards?/i, 'visa'),
    C('axis-burgundy', 'axis', 'Burgundy Private', metal('#3d0a1f', '#0c0206'), /burgundy/i, 'visa', { metal: 1, edge: '#b8954b' }),
    // Kotak
    C('kotak-811', 'kotak', '811', split(118, '#e31c24', 52, '#0a3a7a'), /\b811\b|dream different/i, 'visa'),
    C('kotak-league', 'kotak', 'League Platinum', lightMetal('#d7dbe0', '#8f969e'), /league/i, 'visa', DARK),
    C('kotak-white', 'kotak', 'White', g('#f7f7f4', '#d8d8d2'), /\bwhite\b/i, 'visa', DARK),
    C('kotak-zen', 'kotak', 'Zen Signature', g('#4a5568', '#1f2530'), /\bzen\b/i, 'visa'),
    C('kotak-royale', 'kotak', 'Royale Signature', L(SHEEN, g('#1b2f63', '#0b1532')), /royale/i, 'visa', { edge: '#b8954b' }),
    C('kotak-myntra', 'kotak', 'Myntra', g3('#ff3f6c', '#ff6b4a', '#ff9a3c'), /myntra/i, 'mc'),
    C('kotak-indianoil', 'kotak', 'IndianOil', L(band('#f37021'), g('#0a3a7a', '#051f45')), /indian ?oil|iocl/i, 'rupay'),
    C('kotak-solitaire', 'kotak', 'Solitaire / Privy', metal('#2a2b2f', '#060607'), /solitaire|privy/i, 'visa', { metal: 1 }),
    // IndusInd
    C('indus-legend', 'indusind', 'Legend', L(SHEEN, g('#1e2747', '#0a0e1c')), /legend/i, 'visa'),
    C('indus-pinnacle', 'indusind', 'Pinnacle', L(SHEEN, g('#4b4f57', '#1c1e22')), /pinnacle/i, 'mc'),
    C('indus-tiger', 'indusind', 'Tiger', L('repeating-linear-gradient(120deg,rgba(0,0,0,.35) 0 6px,transparent 6px 18px)', g('#f28c1b', '#a84f05')), /tiger/i, 'visa'),
    C('indus-eazydiner', 'indusind', 'EazyDiner', g('#b3122b', '#5c0915'), /eazy ?diner/i, 'mc'),
    C('indus-avios', 'indusind', 'Avios', g('#1a2c5b', '#0b1530'), /avios/i, 'visa'),
    C('indus-celesta', 'indusind', 'Celesta / Crest', metal('#2a2b2f', '#060607'), /celesta|crest/i, 'visa', { metal: 1 }),
    C('indus-platinum', 'indusind', 'Platinum', lightMetal('#cfd4da', '#8a9199'), /platinum/i, 'visa', DARK),
    // IDFC FIRST
    C('idfc-wealth', 'idfc', 'Wealth', metal('#2a2b2f', '#08080a'), /wealth/i, 'visa', { metal: 1, edge: '#a3242d' }),
    C('idfc-private', 'idfc', 'FIRST Private', metal('#1d1d20', '#020203'), /private/i, 'visa', { metal: 1 }),
    C('idfc-ashva', 'idfc', 'Ashva', metal('#7a4a2a', '#2e1a0e'), /ashva/i, 'mc', { metal: 1 }),
    C('idfc-mayura', 'idfc', 'Mayura', metal('#0f5d63', '#062a2e'), /mayura/i, 'mc', { metal: 1 }),
    C('idfc-select', 'idfc', 'Select', L(SHEEN, g('#5a1218', '#1f0507')), /select/i, 'visa'),
    C('idfc-millennia', 'idfc', 'Millennia', L(dot('88%', '115%', 40, 'rgba(255,255,255,.12)'), g('#b52a33', '#651017')), /millennia/i, 'visa'),
    C('idfc-classic', 'idfc', 'Classic', g('#9c1d26', '#560c12'), /classic/i, 'visa'),
    C('idfc-wow', 'idfc', 'WOW', g('#c2272f', '#6e1016'), /\bwow\b/i, 'visa'),
    C('idfc-power', 'idfc', 'Power+ (HPCL)', L(band('#e31e24'), g('#1b4f9c', '#0b2a5a')), /power/i, 'rupay'),
    C('idfc-swyp', 'idfc', 'SWYP', g('#6a2bd9', '#2f1070'), /swyp/i, 'visa'),
    // AU
    C('au-lit', 'au', 'LIT', g3('#ff7a1a', '#d03d7d', '#6a2a9a'), /\blit\b/i, 'visa'),
    C('au-zenith', 'au', 'Zenith+', metal('#2a2620', '#080706'), /zenith/i, 'visa', { metal: 1, edge: '#c9a54f' }),
    C('au-vetta', 'au', 'Vetta', L(SHEEN, g('#18505a', '#082328')), /vetta/i, 'visa'),
    C('au-altura', 'au', 'Altura', g('#2c62c4', '#123068'), /altura/i, 'visa'),
    C('au-ixigo', 'au', 'ixigo', g('#fc6d2b', '#b13a06'), /ixigo/i, 'rupay'),
    // Yes
    C('yes-marquee', 'yes', 'Marquee', metal('#24262b', '#050506'), /marquee/i, 'visa', { metal: 1 }),
    C('yes-reserv', 'yes', 'Reserv', L(SHEEN, g('#3a3e46', '#13151a')), /reserv/i, 'visa'),
    C('yes-elite', 'yes', 'Elite+', L(SHEEN, g('#1b3d78', '#0a1b3a')), /elite/i, 'mc'),
    C('yes-kiwi', 'yes', 'Kiwi', g('#2fd27a', '#0f8a47'), /kiwi/i, 'rupay'),
    C('yes-popclub', 'yes', 'POP-CLUB', g3('#ff5f6d', '#c2338c', '#5a2ab8'), /pop ?club/i, 'rupay'),
    // RBL
    C('rbl-worldsafari', 'rbl', 'World Safari', L(ripple('rgba(255,255,255,.05)'), g('#2b4c7e', '#10203d')), /safari/i, 'mc'),
    C('rbl-icon', 'rbl', 'Icon', metal('#2a2b2f', '#08080a'), /\bicon\b/i, 'visa', { metal: 1 }),
    C('rbl-shoprite', 'rbl', 'ShopRite', g('#1c8a5a', '#0b4d31'), /shop ?rite/i, 'mc'),
    C('rbl-maxima', 'rbl', 'Platinum Maxima', lightMetal('#d3d7dd', '#8b929a'), /maxima/i, 'mc', DARK),
    C('rbl-bajaj', 'rbl', 'Bajaj Finserv', g('#0072bc', '#003f68'), /bajaj/i, 'mc'),
    C('rbl-indianoil', 'rbl', 'IndianOil', L(band('#f37021'), g('#23418f', '#111f4a')), /indian ?oil|iocl/i, 'mc'),
    // Federal and partners
    C('fed-scapia', 'federal', 'Scapia', g3('#b4a7f5', '#7c6ae6', '#4c3db8'), /scapia/i, 'visa'),
    C('fed-celesta', 'federal', 'Celesta', metal('#26282d', '#08090a'), /celesta/i, 'visa', { metal: 1 }),
    C('fed-imperio', 'federal', 'Imperio', L(SHEEN, g('#123a72', '#081a36')), /imperio/i, 'visa'),
    C('fed-signet', 'federal', 'Signet', g('#0f7d86', '#06393e'), /signet/i, 'visa'),
    C('onecard-metal', 'onecard', 'OneCard', metal('#3a3b40', '#0b0b0d'), /one ?card/i, 'visa', { metal: 1 }),
    C('slice-card', 'slice', 'slice', g('#7a3cf2', '#3a1592'), /slice/i, 'visa'),
    C('uni-card', 'uni', 'Uni', g('#f3f1ea', '#d9d5c9'), /\buni\b/i, 'visa', DARK),
    C('jupiter-edge', 'jupiter', 'Edge', g('#ff7a45', '#c2410c'), /edge|jupiter/i, 'rupay'),
    // HSBC, Standard Chartered, Amex, others
    C('hsbc-premier', 'hsbc', 'Premier', metal('#2a2b2f', '#060607'), /premier/i, 'mc', { metal: 1 }),
    C('hsbc-travelone', 'hsbc', 'TravelOne', g('#1e4e8c', '#0b2549'), /travel ?one/i, 'mc'),
    C('hsbc-liveplus', 'hsbc', 'Live+', L(split(135, '#db0011', 22, 'transparent'), g('#f5f5f5', '#d6d6d6')), /live/i, 'visa', DARK),
    C('hsbc-platinum', 'hsbc', 'Visa Platinum', lightMetal('#cfd4da', '#8a9199'), /platinum|cashback/i, 'visa', DARK),
    C('sc-ultimate', 'sc', 'Ultimate', L(SHEEN, g('#2a2b2f', '#08080a')), /ultimate/i, 'visa'),
    C('sc-smart', 'sc', 'Smart', g('#14b37d', '#0473ea'), /smart/i, 'visa'),
    C('sc-emt', 'sc', 'EaseMyTrip', g('#2a6fdb', '#0e3a80'), /ease ?my ?trip/i, 'visa'),
    C('sc-rewards', 'sc', 'Rewards', g('#0473ea', '#023b80'), /rewards?/i, 'visa'),
    C('amex-platinum', 'amex', 'Platinum Card', lightMetal('#e0e3e7', '#9aa1a9'), /platinum ?(card|charge)?$|platinum charge|\bplat\b/i, 'amex', Object.assign({ metal: 1 }, DARK)),
    C('amex-plat-travel', 'amex', 'Platinum Travel', L(SHEEN, g('#7d8794', '#3a414b')), /platinum ?travel/i, 'amex'),
    C('amex-plat-reserve', 'amex', 'Platinum Reserve', L(SHEEN, g('#4a4f57', '#1c1f24')), /reserve/i, 'amex'),
    C('amex-gold', 'amex', 'Gold Card', lightMetal('#e8c878', '#a77c2b'), /\bgold\b/i, 'amex', DARK),
    C('amex-mrcc', 'amex', 'Membership Rewards', L(SHEEN, g('#3a8fd6', '#145a96')), /membership|mrcc/i, 'amex'),
    C('amex-smartearn', 'amex', 'SmartEarn', g('#2b6fca', '#103e7c'), /smart ?earn/i, 'amex'),
    C('bob-eterna', 'bob', 'Eterna', L(SHEEN, g('#1c2340', '#0a0d1c')), /eterna/i, 'visa', { edge: '#c9a54f' }),
    C('bob-premier', 'bob', 'Premier', L(SHEEN, g('#a77c2b', '#5a3f10')), /premier/i, 'visa'),
    C('bob-snapdeal', 'bob', 'Snapdeal', g('#e40046', '#7c0026'), /snapdeal/i, 'visa'),
    C('bob-irctc', 'bob', 'IRCTC', split(125, '#f26a2e', 70, '#14306b'), /irctc/i, 'rupay'),
    C('pnb-select', 'pnb', 'RuPay Select', L(SHEEN, g('#7a1033', '#3a0617')), /select/i, 'rupay', { edge: '#f9b51b' }),
    C('canara-select', 'canara', 'RuPay Select', L(SHEEN, g('#0a86c6', '#043b58')), /select/i, 'rupay', { edge: '#ffcb05' }),
  ];

  /* generic finishes anyone can pick (cards it does not know) */
  const FINISH = [
    C('x-black', '', 'Black metal', metal('#3b3b40', '#0b0b0d'), null, null, { metal: 1 }),
    C('x-silver', '', 'Silver', lightMetal('#d9dde2', '#8d949c'), null, null, DARK),
    C('x-gold', '', 'Gold', lightMetal('#ecd08a', '#a27a2c'), null, null, DARK),
    C('x-rose', '', 'Rose gold', lightMetal('#f0c2b4', '#b07465'), null, null, DARK),
    C('x-blue', '', 'Blue', g('#3d6fd0', '#1f3f86'), null, null),
    C('x-purple', '', 'Purple', g('#7a55c8', '#3f2778'), null, null),
    C('x-teal', '', 'Teal', g('#21a093', '#0d5b54'), null, null),
    C('x-red', '', 'Red', g('#c0504f', '#772f2f'), null, null),
  ];

  const byId = new Map(BANKS.map(b => [b.id, b]));
  const cardById = new Map(CARDS.concat(FINISH).map(c => [c.id, c]));
  const NET = { visa: 'VISA', mc: 'Mastercard', mastercard: 'Mastercard', rupay: 'RuPay', amex: 'AMEX', diners: 'Diners Club' };
  const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  /* the bank from what was picked or typed, else from the account's name */
  const bankOf = (provider, name, kind) => {
    const p = norm(provider);
    if (p) { const hit = BANKS.find(b => norm(b.name) === p || norm(b.short) === p || b.id === p); if (hit) return hit; }
    const order = kind === 'wallet' ? BANKS.filter(b => b.kind === 'wallet').concat(BANKS.filter(b => b.kind !== 'wallet'))
      : kind === 'card' ? BANKS.filter(b => b.kind !== 'wallet')                       // a card is never a wallet (Amazon Pay → the ICICI card)
      : BANKS.filter(b => b.kind !== 'wallet').concat(BANKS.filter(b => b.kind === 'wallet'));
    for (const s of [provider, name]) { const t = String(s || ''); if (!t.trim()) continue; const hit = order.find(b => b.match.test(t)); if (hit) return hit; }
    return null;
  };
  const cardFor = (a, bank) => {
    const text = (a.name || '') + ' ' + (a.provider || '');
    if (bank) { const c = CARDS.find(x => x.bank === bank.id && x.match.test(a.name || '')); if (c) return c; return null; }
    return CARDS.find(x => x.match.test(text)) || null;              // no bank known: the card names it (Amazon Pay → ICICI…)
  };
  const hueBg = name => { const H = ['#2f6db0', '#5b4bb7', '#3d5fc4', '#7a4fb8', '#2a7fa8']; const h = H[[...String(name || '')].reduce((x, ch) => (x * 31 + ch.charCodeAt(0)) >>> 0, 7) % H.length]; return g(h, 'color-mix(in srgb,' + h + ' 60%,#000)'); };

  App.BANKS = BANKS;
  App.CARD_FINISHES = FINISH;
  App.cardsOf = bankId => CARDS.filter(c => c.bank === bankId);
  App.cardById = id => cardById.get(id) || null;
  App.bankOf = bankOf;
  App.NETWORKS = [['visa', 'Visa'], ['mc', 'Mastercard'], ['rupay', 'RuPay'], ['amex', 'Amex'], ['diners', 'Diners Club']];
  /** the look of an account or card: background, text colour, edge, finish, and the plain-text details */
  App.cardLook = a => {
    a = a || {};
    if (a.kind === 'cash') return { bg: L(dot('92%', '115%', 34, 'rgba(255,255,255,.14)'), g('#2f9a70', '#145c40')), bankShort: 'CASH', bank: '', card: '', net: '' };
    const bank = bankOf(a.provider, a.name, a.kind);
    const pick = String(a.card_look || '').trim();
    let card = null;
    const auto = a.kind === 'card' ? cardFor(a, bank) : null;
    if (a.kind === 'card') {
      if (pick && pick !== 'bank') card = cardById.get(pick) || null;
      else if (!pick) card = auto;
    }
    const known = card && card.bank ? card : auto;                 // a finish picked by hand still knows its bank
    const realBank = bank || (known && known.bank ? byId.get(known.bank) : null);
    const look = card || realBank;
    const net = String(a.network || (card && card.net) || '').toLowerCase();
    return {
      id: card ? card.id : realBank ? realBank.id : '',
      bg: look ? look.bg : a.kind === 'card' ? g('#c0504f', '#772f2f') : a.kind === 'wallet' ? g('#2b8a9a', '#155560') : hueBg(a.name),
      ink: (look && look.ink) || '', light: !!(look && look.light), edge: (look && look.edge) || '', metal: !!(look && look.metal),
      bank: realBank ? realBank.name : String(a.provider || ''), bankShort: realBank ? realBank.short : String(a.provider || '').toUpperCase().slice(0, 14),
      card: card && card.bank ? card.name : '', net: NET[net] && NET[net] !== (realBank && realBank.short) ? NET[net] : '',   // not "AMEX · AMEX"
    };
  };
  /** inline style for an element drawn in a look */
  App.cardStyle = k => 'background:' + k.bg + ';' + (k.ink ? 'color:' + k.ink + ';' : '') + (k.edge ? '--edge:' + k.edge + ';' : '');
})();
