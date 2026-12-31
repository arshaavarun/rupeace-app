/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* The last step of the first setup: Invite your family (owner's OK of the picture, 30 Dec 2026). Everyone added in the first step, each with
   their own Invite button, which opens the invite pop-up with their name already in it. The people, who is where, Cancel invite and Send again are
   the Family page's own (core/phone-family.js App.ps.fam). Always on, no switch
   (owner, 30 Dec 2026: "This will be permanent"): the family step itself has no Invite and no codes.
   Not there for a family kept only on this phone (nobody can be invited yet), or after "It is just me". */
(function () {
'use strict';
const App = window.App;
const { S, cap, fam, href, isMe, listCard, row, top } = App.ps;
const T = 'Invite your family';
const others = l => (l || []).filter(p => p.active !== 0 && !isMe(p));
const solo = () => { try { return localStorage.getItem('rp.familySolo') === '1'; } catch (e) { return false; } };

App.inviteStep = {
  def: { id: 'invite', s: 'invite', t: T, ic: 'family', end: 1, say: 'They see the same accounts and entries on their own phone. You can also do this later, in Account › Family.' },
  here: () => fam.on() && (others(App.opt && App.opt.people).length > 0 || !solo()),
  /** answered: someone was invited, or already joined */
  done: () => others(App.opt && App.opt.people).some(p => fam.placeOf(p) !== 'off'),
};

S.invite = async el => {
  const { rows } = await App.api.get('/api/setup/people'), l = others(rows);
  if (!l.length || !fam.on()) { setTimeout(() => App.swap(href('family')), 0); el.innerHTML = ''; return; }   // nobody to invite: the Family page
  const line = p => (fam.placeOf(p) === 'off' ? row({ attrs: 'data-iv="' + p.id + '"', av: p.name, avId: p.id, title: p.name, sub: fam.about(p), go: false, tag: '<span class="btn iv-b">Invite</span>' }) : fam.rowOf(p));
  const group = (k, t) => { const g = l.filter(p => fam.placeOf(p) === k); return g.length ? cap(t) + listCard(g.map(line)) : ''; };
  el.innerHTML = top(T, '#/account') + group('on', 'Use RuPeace') + group('wait', 'Waiting to join') + group('off', 'Without the app');
  fam.taps(el, rows);
  el.addEventListener('click', e => { const b = e.target.closest('[data-iv]'), p = b && l.find(x => String(x.id) === b.dataset.iv);
    if (p) App.inviteSheet({ id: p.id, name: p.name, relation: p.relation, email: p.email || '' }); });
};
})();
