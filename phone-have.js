/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* What this family has set up, so that nothing is offered that cannot be used yet (owner, 30 Dec 2026: with no loan or savings place, the + shows
   only the new ones; an EMI, a rate change or a new value "should not even be applicable"). Asked by the + menus and tiles (phone.js), the ways to pay
   (phone-add.js, phone-settings.js), the types of a new recurring (phone-settings.js) and Help (phone-helper.js). It only reads App.opt.
     App.have.loans()      the loans still open: not hidden, not closed      .bankLoans()  without money borrowed from family or friends: those with a rate
     App.have.places()     the savings places still open
     App.have.loan(id), .place(id)   this one is still open
     App.have.ever(kind)   there was one once ('loans', 'savings'), closed ones too
     App.have.transfer()   two accounts to move money between
     App.have.methods(cur) the ways to pay: Credit card only with a card, or when it is what is picked already
     App.have.type(t, cur) this type of money can be used for something new, or it is what is picked already */
(function () {
'use strict';
const App = window.App;
const all = k => (App.opt && App.opt[k]) || [], live = k => all(k).filter(x => x.active !== 0 && !String(x.closed_on || '').trim()), one = (l, id) => id != null && l.some(x => String(x.id) === String(id));
const H = App.have = {
  loans: () => live('loans'), bankLoans: () => live('loans').filter(l => l.kind !== 'family'), places: () => live('savings'),
  loan: id => one(H.loans(), id), place: id => one(H.places(), id), ever: k => all(k).length > 0,
  transfer: () => live('accounts').length > 1,
  methods: cur => ((App.opt && App.opt.choices && App.opt.choices.methods) || []).filter(m => m !== 'Credit card' || m === cur || live('accounts').some(a => a.kind === 'card')),
  type: (t, cur) => t === cur || (t === 'loan' ? H.loans().length > 0 : t === 'savings' ? H.places().length > 0 : t === 'transfer' ? H.transfer() : true),
};
})();
