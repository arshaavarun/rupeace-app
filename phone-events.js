/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* core/phone-events.js — p100: events on Home, and the few questions about them.
   An event runs from its From date till its Until date (same day: one day; no Until: till someone closes it). After its
   Until date it is Ended but still open, so the last spends can go on it, till someone closes it.
   Each person has at most one default event (settings 'events'.def, per person since p101): the new spends they pay get
   it for them while it is on (App.eventFor), so two people can be on two events at once. A family event can be anyone's
   default; an event For one person only that person's. On an event's first day each person it fits is asked (on their
   own phone) whether their new spends should go on it; when their default ends and another event with an end date is on,
   it asks which one now (only events with no end date left: no question).
   Home shows the events that are on or ended as small cards, three a page (ended first, then the default); a card that
   is on asks to become the default, an ended one asks to be closed. Hiding them on Home is for this phone only. */
(() => {
  const esc = App.esc;
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };
  const MUTE = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9a6 6 0 0 1 9.3-5"/><path d="M18 11v3l2 3H6"/><path d="M6 9v5l-2 3"/><path d="M10 20a2 2 0 0 0 4 0"/><path d="M3 3l18 18"/></svg>';
  const HUES = ['#2f6fb0', '#8a4fb8', '#b0662f', '#3c8a5a', '#2b8a9a', '#a8486a'];
  const hueOf = ev => hueMap[ev.id] || HUES[[...String(ev.name || '')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length];
  let hueMap = {};
  const huesFor = list => {                                          // each card on Home its own colour, as far as there are colours
    const used = new Set(); hueMap = {};
    list.forEach(ev => { let h = hueOf(ev); if (used.has(h) && used.size < HUES.length) h = HUES.find(x => !used.has(x)); used.add(h); hueMap[ev.id] = h; });
  };
  const dm = iso => Number(iso.slice(8, 10)) + ' ' + App.MN[Number(iso.slice(5, 7)) - 1].slice(0, 3);
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const T = () => App.today();
  const addD = (iso, k) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + k); return d.toISOString().slice(0, 10); };

  /* ---------- words ---------- */
  App.evWhen = ev => {                                              // one short line: the + form's event list
    if (ev.state === 'done') return 'Closed' + (ev.closed ? ' ' + dm(ev.closed) : '');
    if (ev.state === 'ended') return 'Ended ' + dm(ev.end_date) + ' · add its last spends';
    if (ev.state === 'coming') return 'From ' + dm(ev.start_date) + (ev.end_date && ev.end_date !== ev.start_date ? ' till ' + dm(ev.end_date) : '');
    return ev.end_date ? (ev.end_date === T() ? 'Last day today' : 'Till ' + dm(ev.end_date)) : 'No end date';
  };
  App.evGroups = list => [['On now', 'on'], ['Ended, not closed yet', 'ended'], ['Coming up', 'coming'], ['Closed', 'done']]
    .map(([h, s]) => [h, list.filter(e => e.state === s)]).filter(x => x[1].length);
  const dates = ev => ev.end_date ? (ev.end_date === ev.start_date ? dm(ev.start_date) : (ev.start_date.slice(0, 7) === ev.end_date.slice(0, 7) ? Number(ev.start_date.slice(8)) : dm(ev.start_date)) + ' – ' + dm(ev.end_date)) : 'From ' + dm(ev.start_date) + ' · no end date';
  const left = ev => (ev.budget > 0 ? (ev.over > 0.5 ? App.money(ev.over) + ' over' : App.money(ev.left) + ' left') : 'Spent ' + App.money(ev.spent));
  const status = ev => {
    if (ev.state === 'ended') return 'Ended';
    if (!ev.end_date) return 'No end';
    const n = days(T(), ev.end_date);
    return n <= 0 ? 'Last day' : n === 1 ? '1 more day' : n + ' more days';
  };

  /* ---------- the family's choices (settings 'events') ---------- */
  /* {v, def: {person: id}, asked: {person: [ids]}}; before p101 one def and one asked for the whole family: kept as '*'
     (everyone who has not picked their own), as google/server/events.js eventsSet_ reads it */
  const norm = o => {
    o = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    const def = {}, asked = {};
    if (o.def && typeof o.def === 'object') Object.keys(o.def).forEach(k => { def[k] = Number(o.def[k]) || 0; }); else if (Number(o.def)) def['*'] = Number(o.def);
    if (Array.isArray(o.asked)) asked['*'] = o.asked.map(Number); else if (o.asked && typeof o.asked === 'object') Object.keys(o.asked).forEach(k => { asked[k] = (o.asked[k] || []).map(Number); });
    return { v: Number(o.v) || 0, def, asked };
  };
  const ME = () => { const m = App.me(); return m ? String(m.id) : '*'; };
  App.evFits = ev => { const m = App.me(); return !(Number(ev.for_id) > 0) || !m || Number(ev.for_id) === Number(m.id); };   // can it be my default?
  const getSet = async () => { try { return norm((await App.api.get('/api/settings/events')).value); } catch (e) { return norm(null); } };
  const putSet = async fn => { const s = await getSet(); fn(s); await App.api.put('/api/settings/events', { value: s }); App.events = null; return s; };
  const addAsked = (s, ids) => { const k = ME(); s.asked[k] = [...new Set((s.asked[k] || []).concat(ids.map(Number)))].slice(-60); };
  App.evSetDefault = id => putSet(s => { s.def[ME()] = Number(id) || 0; if (id) addAsked(s, [id]); });   // mine only
  App.evClose = async ev => {
    await App.api.put('/api/setup/events/' + ev.id, { closed: T() });
    await putSet(s => { Object.keys(s.def).forEach(k => { if (s.def[k] === ev.id) s.def[k] = 0; }); });   // closed: nobody's default
    App.events = null;
  };
  const nameOf = id => { const p = ((App.opt && App.opt.people) || []).find(x => String(x.id) === String(id)); return p ? p.name : ''; };
  App.evForName = ev => (Number(ev.for_id) > 0 ? nameOf(ev.for_id) : '');
  App.evReopen = async ev => { await App.api.put('/api/setup/events/' + ev.id, { closed: '' }); App.events = null; };
  /* p100 update: an event with no Until made before it was a one-day event. One that began over a month ago is taken as
     that, without a question; newer ones are asked about once ("still going?"). */
  const stale = (e, t) => !e.end_date && !e.closed && e.start_date < addD(t, -30);
  const load = async () => { const r = await App.api.get('/api/events'); App.events = r.events || []; return r; };

  /* ---------- hiding the cards on Home (this phone only) ---------- */
  const FOREVER = 8.64e15;
  App.evMuteIco = MUTE;
  App.evHidden = () => { const u = Number(LS.get('rp.evHide', 0)) || 0; return u > Date.now() ? u : 0; };
  App.evShow = () => LS.set('rp.evHide', null);
  App.evHiddenText = () => {
    const u = App.evHidden(); if (!u) return '';
    if (u >= FOREVER) return 'Hidden on Home';
    const d = new Date(u), iso = new Date(u + 330 * 60000).toISOString().slice(0, 10);
    const tm = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
    return 'Hidden on Home till ' + (iso === T() ? tm + ' today' : iso === addD(T(), 1) ? tm + ' tomorrow' : dm(iso));
  };

  /* ---------- the animated "New spends will look like this" (transform and opacity only: smooth on any phone) ---------- */
  const SNIP_CATS = [['Food', 'Food'], ['Travel', 'Travel'], ['Shopping', 'Shopping'], ['Fuel', 'Fuel']];
  const snip = name => '<div class="evs"><span class="evs-cap">New spends will look like this</span><div class="evs-clip" aria-hidden="true"><div class="evs-st">' +
    '<div class="evs-hd evs-dim"><b>New expense</b><i>✕</i></div>' +
    '<div class="evs-amt evs-dim"><small>₹</small>1,200</div>' +
    '<div class="evs-note"><span class="evs-rc">' + App.ico('receipt') + '</span><span class="evs-ds">Lunch</span>' +
      '<span class="evs-pill' + (name ? '' : ' none') + '">' + App.ico('paperplane') + '<span data-evsn>' + esc(name || 'Event') + '</span><i>✕</i></span></div>' +
    '<div class="evs-cats evs-dim">' + SNIP_CATS.map(([c, l]) => '<span><i style="--h:' + App.hue(c) + '">' + App.iconFor(c, 'expense') + '</i><small>' + l + '</small></span>').join('') + '</div>' +
    '<div class="evs-keys evs-dim">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(k => '<span>' + k + '</span>').join('') + '</div>' +
    '</div></div></div>';
  const snipFit = d => {                                             // the overview and the close-up, worked out once
    const clip = d.querySelector('.evs-clip'); if (!clip) return;
    const st = clip.querySelector('.evs-st'), cw = clip.clientWidth, ch = clip.clientHeight;
    st.style.width = (cw - 16) + 'px';                                // laid out at the close-up's size: the zoom only shrinks it, never draws it bigger
    const note = st.querySelector('.evs-note'), sh = st.offsetHeight, s0 = (ch - 16) / sh, ny = note.offsetTop + note.offsetHeight / 2;
    const at = (s, y) => 'translate3d(' + ((cw - (cw - 16) * s) / 2).toFixed(1) + 'px,' + (ch / 2 - y * s).toFixed(1) + 'px,0) scale(' + s.toFixed(4) + ')';   // stage point y at the middle
    // never quite still (a slow drift where it rests): a resting layer gets redrawn at that size, and the next move stutters
    const o0 = at(s0, sh / 2), o1 = at(s0 * 1.02, sh / 2), z0 = at(0.97, ny), z1 = at(1, ny);
    clip.classList.add('go');
    if (App.reduced() || !st.animate) { st.style.transform = z1; return; }
    const E = 'cubic-bezier(.45, 0, .25, 1)';
    st.animate([{ offset: 0, transform: o0 }, { offset: 0.22, transform: o1, easing: E }, { offset: 0.42, transform: z0 }, { offset: 0.82, transform: z1, easing: E }, { offset: 1, transform: o0 }],
      { duration: 5000, iterations: Infinity });
  };
  const snipName = (d, ev) => { const p = d.querySelector('.evs-pill'); if (!p) return; p.classList.toggle('none', !ev); p.querySelector('[data-evsn]').textContent = ev ? ev.name : 'Event'; };

  /* ---------- sheets ---------- */
  const sheet = (title, body, cls) => App.bsheet({ title, cls: 'qa evq-sheet' + (cls ? ' ' + cls : ''), focus: false, body });
  const radio = (val, on, name, sub) => '<button type="button" class="evq-r' + (on ? ' on' : '') + '" role="radio" aria-checked="' + on + '" data-evr="' + val + '"><span class="dot"></span><span class="tx"><b>' + esc(name) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></button>';
  const evSub = ev => dates(ev) + (ev.budget > 0 ? ' · budget ' + App.money(ev.budget) : '');
  const foot = (a, b) => '<div class="qa-foot evq-foot"><button type="button" class="btn" data-evno>' + a + '</button><button type="button" class="btn primary" data-evok>' + b + '</button></div>';

  /* Pick which event new spends go to: the events, then Neither. Resolves the id, 0 for Neither, null for Later (asked
     again tomorrow), undefined when closed with ✕ (asked again the next time the app opens). */
  const pick = ({ title, q, list, sel, hint, ok }) => new Promise(res => {
    let cur = sel != null ? sel : list[0].id, done = false;
    const d = sheet(title, '<div class="evq"><p class="evq-q">' + esc(q) + '</p><div class="evq-rs" role="radiogroup" aria-label="' + esc(q) + '">' +
      list.map(ev => radio(ev.id, ev.id === cur, ev.name, ev.sub || evSub(ev))).join('') + radio(0, cur === 0, 'Neither', 'I will pick for each spend') + '</div>' +
      snip(cur ? (list.find(e => e.id === cur) || {}).name : '') + (hint ? '<p class="evq-h">' + esc(hint) + '</p>' : '') + '</div>' + foot('Later', ok || 'Use event'));
    const end = v => { if (done) return; done = true; d.close2(); res(v); };
    d.addEventListener('click', e => {
      const r = e.target.closest('[data-evr]');
      if (r) { cur = Number(r.dataset.evr); d.querySelectorAll('[data-evr]').forEach(x => { const on = x === r; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }); snipName(d, list.find(x => x.id === cur)); return; }
      if (e.target.closest('[data-evok]')) return end(cur);
      if (e.target.closest('[data-evno]')) return end(null);
    });
    const ob = new MutationObserver(() => { if (!d.isConnected) { ob.disconnect(); if (!done) { done = true; res(undefined); } } }); ob.observe(document.body, { childList: true });   // ✕ or a tap outside: undefined
    requestAnimationFrame(() => requestAnimationFrame(() => snipFit(d)));
  });

  /* a card that is on: make it the default */
  const makeDefault = (ev, all) => {
    const was = all.find(x => x.def && x.id !== ev.id);
    const d = sheet('Make ' + ev.name + ' your default?', '<div class="evq"><p class="evq-s">Starting now, new expenses get ' + esc(ev.name) + ' tagged on them automatically.' + (was ? ' ' + esc(was.name) + ' stops being picked for you.' : '') + ' This is only yours, the others pick their own.</p>' +
      snip(ev.name) + '<p class="evq-h">Any expense can still be moved. Tap ✕ on event, or pick another.</p></div>' + foot('See event', 'Use event'));
    d.addEventListener('click', async e => {
      if (e.target.closest('[data-evno]')) { d.close2(); location.hash = '#/events?id=' + ev.id; return; }
      if (!e.target.closest('[data-evok]')) return;
      try { await App.evSetDefault(ev.id); d.close2(); App.toast('Your new spends go to ' + ev.name); App.refresh(); } catch (x) { App.toast(x.message); }
    });
    requestAnimationFrame(() => requestAnimationFrame(() => snipFit(d)));
  };

  /* an ended card: close it? */
  App.evCloseAsk = ev => {
    const d = sheet(ev.name + ' ended on ' + dm(ev.end_date), '<div class="evq"><div class="evq-ev"><span class="ic" style="--c:' + hueOf(ev) + '">' + App.ico('paperplane') + '</span><span class="tx"><b>' + esc(ev.name) + '</b><small>' +
      esc(dates(ev) + ' · ' + (!ev.count ? (ev.budget > 0 ? 'budget ' + App.money(ev.budget) + ' · ' : '') + 'no spends yet' : (ev.budget > 0 ? App.money(ev.spent) + ' spent of ' + App.money(ev.budget) : 'spent ' + App.money(ev.spent)) + ' · ' + ev.count + (ev.count === 1 ? ' spend' : ' spends'))) + '</small></span></div>' +
      '<p class="evq-q">Close it now?</p><p class="evq-s">Moves to Finished and stops showing everywhere. Add any last spends first before closing it.</p></div>' + foot('Add a spend', 'Close event'));
    d.addEventListener('click', async e => {
      if (e.target.closest('[data-evno]')) { d.close2(); setTimeout(() => App.quickAdd({ preset: { type: 'expense', event_id: ev.id } }), 220); return; }
      if (!e.target.closest('[data-evok]')) return;
      try { await App.evClose(ev); d.close2(); App.toast(ev.name + ' is closed'); App.refresh(); } catch (x) { App.toast(x.message); }
    });
  };

  /* hide the cards on Home for a while (this phone) */
  const hideAsk = def => {
    const now = Date.now(), tm = ms => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).toLowerCase();
    const isoOf = ms => new Date(ms + 330 * 60000).toISOString().slice(0, 10);
    const OPTS = [['8h', '8 hours', now + 8 * 36e5], ['1d', '1 day', now + 864e5], ['1w', '1 week', now + 7 * 864e5], ['1m', '1 month', now + 30 * 864e5], ['f', 'Until I show them again', FOREVER]];
    const sub = (k, ms) => (k === 'f' ? 'From Ahead › Events' : k === '8h' || k === '1d' ? 'Till ' + tm(ms) + (isoOf(ms) === T() ? ' today' : ' tomorrow') : 'Till ' + dm(isoOf(ms)));
    let cur = '1d';
    const d = sheet('Hide events on Home for', '<div class="evq"><p class="evq-s">Only on this phone.' + (def ? ' Your new spends still go to ' + esc(def.name) + '.' : '') + '</p><div class="evq-rs" role="radiogroup" aria-label="Hide for">' +
      OPTS.map(([k, l, ms]) => radio(k, k === cur, l, sub(k, ms))).join('') + '</div></div>' + foot('Cancel', 'Hide'));
    d.addEventListener('click', e => {
      const r = e.target.closest('[data-evr]');
      if (r) { cur = r.dataset.evr; d.querySelectorAll('[data-evr]').forEach(x => { const on = x === r; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }); return; }
      if (e.target.closest('[data-evno]')) return d.close2();
      if (e.target.closest('[data-evok]')) { LS.set('rp.evHide', OPTS.find(o => o[0] === cur)[2]); d.close2(); App.toast('Events hidden on Home · Ahead › Events shows them'); App.refresh(); }
    });
  };

  /* ---------- Home ---------- */
  const card = ev => {
    const pct = ev.budget > 0 ? Math.min(100, ev.spent / ev.budget * 100) : 0, over = ev.over > 0.5, end = ev.state === 'ended', def = ev.def && !end, who = App.evForName(ev);
    return '<button type="button" class="evh-c' + (def ? ' on' : '') + (end ? ' ended' : '') + '" data-evh="' + ev.id + '" style="--c:' + hueOf(ev) + '" aria-label="' +
      esc(ev.name + (who ? ', for ' + who : '') + ', ' + status(ev) + ', ' + left(ev) + (def ? ', your default for new spends' : '')) + '">' +
      '<span class="top"><span class="ic' + (who ? ' fc' : '') + '">' + (who ? App.face(ev.for_id, 'evh-fc') : App.ico('paperplane')) + '</span><span class="st' + (end ? ' end' : '') + '">' + esc(status(ev)) + '</span></span>' +
      '<b>' + esc(ev.name) + '</b><span class="bar"><i class="' + (over ? 'over' : '') + '" style="width:' + pct.toFixed(1) + '%"></i></span>' +
      '<span class="lf' + (over ? ' over' : '') + '">' + esc(left(ev)) + '</span></button>';
  };
  App.evHome = async el => {
    const host = el.querySelector('[data-ev-home]'); if (!host) return;
    let r; try { r = await load(); } catch (e) { return; }
    if (!host.isConnected) return;
    const evs = r.events.filter(e => (e.state === 'on' || e.state === 'ended') && !(!r.v && (stale(e, T()) || (e.end_date && e.end_date < addD(T(), -3)))));   // before the update is sorted out: not the old ones
    const def = evs.find(e => e.def);
    const order = evs.filter(e => e.state === 'ended').sort((a, b) => (a.end_date < b.end_date ? -1 : 1))
      .concat(def && def.state === 'on' ? [def] : [], evs.filter(e => e.state === 'on' && !e.def));
    huesFor(order);
    if (!order.length || App.evHidden()) host.innerHTML = '';
    else {
      const pages = []; for (let i = 0; i < order.length; i += 3) pages.push(order.slice(i, i + 3));
      host.innerHTML = '<section class="evh"><div class="evh-h"><span class="t">Events<small>' + (def && def.state === 'on' ? 'All new spends defaulted to ' + esc(def.name) : 'Tap one to put new spends on it') + '</small></span>' +
        '<button type="button" class="evh-mute" data-evmute aria-label="Hide events on Home for a while">' + MUTE + '</button></div>' +
        '<div class="wl-pages evh-pages" data-evpages>' + pages.map(pg => '<div class="wl-page evh-page">' + pg.map(card).join('') + '</div>').join('') + '</div>' +
        (pages.length > 1 ? '<div class="wl-dots" aria-hidden="true">' + pages.map((_, i) => '<i' + (i ? '' : ' class="on"') + '></i>').join('') + '</div>' : '') + '</section>';
      const box = host.querySelector('[data-evpages]'), dots = [...host.querySelectorAll('.wl-dots i')];
      box.addEventListener('scroll', () => { const k = Math.round(box.scrollLeft / Math.max(1, box.clientWidth)); dots.forEach((x, i) => x.classList.toggle('on', i === k)); }, { passive: true });
      host.onclick = e => {
        if (e.target.closest('[data-evmute]')) return hideAsk(def && def.state === 'on' ? def : null);
        const c = e.target.closest('[data-evh]'); if (!c) return;
        const ev = r.events.find(x => String(x.id) === c.dataset.evh); if (!ev) return;
        if (ev.state === 'ended') return App.evCloseAsk(ev);
        if (ev.def || !App.evFits(ev)) { location.hash = '#/events?id=' + ev.id; return; }   // someone else's event: only theirs to pick
        makeDefault(ev, r.events);
      };
    }
    setTimeout(() => { if (host.isConnected) App.evPrompts(r); }, 700);
  };

  /* ---------- the questions, at most one at a time, when nothing else is open ---------- */
  let busy = false, quiet = false;                                  // quiet: closed with ✕, so not again till the app opens again
  // never over the PIN screen, the splash, a walk-through or another sheet: wait for them (as core/phone-update.js)
  const free = () => !document.querySelector('#rpSplash:not(.out), .rp-lock, .hx, .gx, .gw, dialog[open]:not([data-closing])') && !!App.opt && !(App.setupActive && App.setupActive()) && !(App.news && App.news.due());
  let wait = null, tries = 0;
  App.evPrompts = async r => {
    if (busy || quiet) return;
    if (r) tries = 0;                                                  // Home shown again: wait for it again
    if (!free()) { if (!wait && tries < 40) wait = setTimeout(() => { wait = null; tries++; if (/^#\/(home)?$|^$/.test(location.hash)) App.evPrompts(); }, 1500); return; }
    tries = 0;
    busy = true;
    try {
      r = r || await load();
      const t = T(), later = LS.get('rp.evLater', '') === t, evs = r.events;
      // 1. once, after this update: older events had "no Until = one day"; now it means "till it is closed"
      if (!r.v) {
        // before this update these were already over: closed on their last day, no question (an empty Until was one day)
        let fixed = 0;
        for (const e of evs.filter(x => !x.closed && (stale(x, t) || (x.end_date && x.end_date < addD(t, -3))))) {
          try { await App.api.put('/api/setup/events/' + e.id, e.end_date ? { closed: e.end_date } : { end_date: e.start_date, closed: e.start_date }); fixed++; } catch (x) { /* next time */ }
        }
        if (fixed) { App.events = null; r = await load(); App.refresh(); }
        const open = r.events.filter(x => !x.end_date && !x.closed);
        if (!open.length) { await putSet(s => { s.v = 1; }); r = await load(); }
        else if (!later) { const ok = await migrate(open); if (ok === undefined) quiet = true; else if (!ok) LS.set('rp.evLater', t); return; }   // the next question waits for Home to show again
        else return;
      }
      if (later) return;
      const all = r.events, def = all.find(e => e.def);
      // 2. the default has ended: which one now? Only when another one with an end date is on.
      if (def && def.state === 'ended') {
        const others = all.filter(e => e.state === 'on' && e.id !== def.id && App.evFits(e)).sort((a, b) => (!a.end_date) - (!b.end_date));   // ones with an end date first, the first picked
        if (!others.some(e => e.end_date)) { await putSet(s => { s.def[ME()] = 0; addAsked(s, others.map(e => e.id)); }); App.refresh(); return; }
        const id = await pick({ title: def.name + ' has ended', q: 'It was your default. Which event should your new spends go to now?', list: others });
        if (id == null) { if (id === null) LS.set('rp.evLater', t); else quiet = true; return; }
        await putSet(s => { s.def[ME()] = id || 0; addAsked(s, others.map(e => e.id)); }); App.refresh();
        if (id) App.toast('Your new spends go to ' + others.find(e => e.id === id).name);
        return;
      }
      // 3. a first day (or one in the last week, if the app was not opened): should new spends go on it?
      const fresh = all.filter(e => e.state === 'on' && !e.def && App.evFits(e) && (r.asked || []).indexOf(e.id) < 0 && e.start_date >= addD(t, -7)).sort((a, b) => (a.start_date < b.start_date ? 1 : -1));   // the newest first, picked
      if (!fresh.length) return;
      const keep = def && def.state === 'on' ? [Object.assign({}, def, { sub: 'Your default now' })] : [];
      const one = fresh.length === 1, f = fresh[0];
      const title = one ? f.name + (f.start_date === t ? ' begins today' : ' began on ' + dm(f.start_date)) : fresh.length + ' events ' + (fresh.every(e => e.start_date === t) ? 'begin today' : 'have begun');
      const id = await pick({ title, q: one && !keep.length ? 'Should the new spends you pay go to it?' : 'Choose one to default all your expenses to be tagged to?', list: fresh.concat(keep), sel: fresh[0].id });
      if (id == null) { if (id === null) LS.set('rp.evLater', t); else quiet = true; return; }
      await putSet(s => { s.def[ME()] = id || 0; addAsked(s, fresh.map(e => e.id)); }); App.refresh();
      if (id) App.toast('Your new spends go to ' + all.find(e => e.id === id).name);
    } catch (e) { /* asked again next time */ } finally { busy = false; }
  };

  /* once: events with no Until made before this update. Ticked: still going (till closed); the rest stay one-day events. */
  const migrate = open => new Promise(res => {
    const t = T(), keep = new Set(open.filter(e => e.start_date >= addD(t, -14)).map(e => e.id));   // only ones from the last month are asked (stale_)
    let done = false;
    const row = e => '<button type="button" class="evq-r chk' + (keep.has(e.id) ? ' on' : '') + '" role="checkbox" aria-checked="' + keep.has(e.id) + '" data-evc="' + e.id + '"><span class="box">✓</span><span class="tx"><b>' + esc(e.name) + '</b><small>' +
      esc('From ' + dm(e.start_date) + (e.count ? ' · ' + e.count + (e.count === 1 ? ' spend' : ' spends') : '')) + '</small></span></button>';
    const d = sheet('Events with no end date', '<div class="evq"><p class="evq-s">Until now, an event with an empty Until was one day. Now it keeps going till you close it. Which of these are still going?</p>' +
      '<div class="evq-rs">' + open.map(row).join('') + '</div><p class="evq-h">The ones not ticked get Until = From, so they stay one-day events.</p></div>' + foot('Later', 'Done'));
    const end = v => { if (done) return; done = true; d.close2(); res(v); };
    d.addEventListener('click', async e => {
      const c = e.target.closest('[data-evc]');
      if (c) { const id = Number(c.dataset.evc); if (keep.has(id)) keep.delete(id); else keep.add(id); c.classList.toggle('on', keep.has(id)); c.setAttribute('aria-checked', String(keep.has(id))); return; }
      if (e.target.closest('[data-evno]')) return end(false);
      if (!e.target.closest('[data-evok]')) return;
      const b = e.target.closest('[data-evok]'); b.disabled = true;
      try {
        for (const x of open.filter(y => !keep.has(y.id))) await App.api.put('/api/setup/events/' + x.id, Object.assign({ end_date: x.start_date }, x.start_date < t ? { closed: x.start_date } : {}));
        await putSet(s => { s.v = 1; }); App.events = null; end(true); App.refresh();
      } catch (x) { b.disabled = false; App.toast(x.message); }
    });
    const ob = new MutationObserver(() => { if (!d.isConnected) { ob.disconnect(); if (!done) { done = true; res(undefined); } } }); ob.observe(document.body, { childList: true });
  });
})();
