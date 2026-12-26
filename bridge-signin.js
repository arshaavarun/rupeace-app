/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace — the first time on a phone in app 2.x: Continue with Google, the family file (found, invited, new or by
   code), this person in it, the PIN. Part of the link to Google, after bridge-hero.js. */
(function () {
'use strict';
const B = window.App && App.br;
if (!B) return;                                // not in the app: bridge.js showed the download page
const { API_URL, G_ICON, feat, choice, esc, firstName, uid, heroBox, pinSetup, lockGet, postWeb, saveFam, savePerson, sameMail, needsPick, wait } = B;

/** First time on this phone (or after five wrong PINs, again: `again`): Google, the family file, the PIN. */
let dpending = null;
/** new families start locked (app 2.6: the hidden copy of the key needs Drive's app data folder) */
const locks = !!(window.RPLock && RPLock.ok && window.RPDrive && RPDrive.features && RPDrive.features.appdata);
function driveSignIn(again) {
  if (dpending) return dpending;
  dpending = new Promise(done => {
    const box = heroBox('Sign in to RuPeace');
    let me = null;

    const welcome = () => {
      const inn = box.show({ hero: 'mid', icon: 'rupee', body:
        '<p class="hx-t">' + (again ? 'Let’s make sure it’s you' : 'Track your Rupees, with <em>RuPeace</em>.') + '</p>' +
        '<p class="hx-s">' + (again ? 'Too many wrong PINs. Sign in with Google, then create a new PIN.' : 'Money matters, made peaceful.') + '</p>' +
        (again ? '' : '<div class="hx-feats">' + feat('coin', 'Smarter spending', 'Every rupee, and what’s left to spend') +
          feat('family', 'Built for every family', 'One home, one data point') +
          (locks ? feat('lock', 'Your data, locked', 'In your Google Drive, open only in RuPeace') : feat('lock', 'Your data, only with you', 'Data on your G Drive')) + '</div>') +
        '<p class="hx-err" role="alert"></p><div class="hx-sp"></div>' +
        '<button class="hx-btn hx-g" type="button" data-g>' + G_ICON + '<span>Continue with Google</span></button>' +
        '<p class="hx-note">RuPeace only gets your name and email from Google.</p>' });
      inn.querySelector('[data-g]').onclick = google;
    };
    const google = async () => {
      box.busy(true); box.err('');
      try { me = await RPDrive.signIn(); }
      catch (e) { box.busy(false); if (!e.cancelled) box.err(e.message); return; }
      try { await RPDrive.allow(); }
      catch (e) { box.busy(false); box.err(e.message); return; }
      if (again && B.fam && B.fam.local) {                           // only on this phone: its own account, then a new PIN
        if (!sameMail(me.email, B.fam.email)) {
          box.busy(false); box.err('This phone’s RuPeace belongs to ' + B.fam.email + '. Sign in with that Google account.');
          try { await RPDrive.signOut(); } catch (e) { /* ignore */ }
          return;
        }
        if (!lockGet()) await pinSetup(box);
        box.close(); dpending = null; done({ id: B.person });
        return;
      }
      look();
    };
    /* the steps while this phone joins its family: k is the one under way (earlier ones are ticked); fam: its name */
    const stepsHtml = (k, fam, bad) => {
      const list = [['Signed in', me.email], [k > 1 ? 'Found your family' : 'Finding your family', k > 1 ? fam : ''],
        ['Getting your family’s money', 'Accounts, entries and plans']].concat(lockGet() ? [] : [['A PIN for this phone', '']]);
      return '<ol class="hx-steps" data-steps>' + list.map((x, i) => '<li class="' + (i < k ? 'ok' + (i === k - 1 ? ' new' : '') : i === k ? (bad ? 'bad' : 'now') : '') + '"' +
        (i === k ? ' aria-current="step"' : '') + '><i aria-hidden="true">' + (i < k ? '✓' : i === k && bad ? '!' : '') + '</i><div>' + esc(x[0]) +
        (x[1] ? '<small>' + esc(x[1]) + '</small>' : '') + '</div></li>').join('') + '</ol>';
    };
    const stepsShow = k => box.show({ hero: 'mid', icon: 'rupee', body:
      '<p class="hx-t">Welcome, ' + esc(firstName(me.name) || me.email) + '</p><p class="hx-s">Getting your family ready on this phone. This takes a few seconds.</p>' +
      stepsHtml(k, '') + '<p class="hx-err" role="alert"></p><div class="hx-sp"></div><p class="hx-note">Your family’s data comes from your own Google Drive.</p>' });
    /** move the steps on (the screen comes back first if another one, like "Almost in", took its place) */
    const step = (k, fam) => { const ol = box.querySelector('[data-steps]'); if (ol) ol.outerHTML = stepsHtml(k, fam); else { stepsShow(k); step(k, fam); } };
    let found = 0;                                                  // family files this Google account has (for the app log)
    const look = async () => {
      const inn = stepsShow(1);
      let files = [];
      try { files = await RPDrive.find(); }
      catch (e) {
        box.err(e.message);
        const ol = inn.querySelector('[data-steps]'); if (ol) ol.outerHTML = stepsHtml(1, '', true);
        inn.querySelector('.hx-note').insertAdjacentHTML('beforebegin', '<button class="hx-btn hx-pri" type="button" data-again>Try again</button>');
        inn.querySelector('[data-again]').onclick = look;
        return;
      }
      found = files.length;
      if (B.fam && files.some(f => f.id === B.fam.id)) return go(() => connect(B.fam.id, false, undefined, 'had'));
      if (files.length) return go(() => connect(files[0].id, false, undefined, files.length > 1 ? 'first' : 'only'));
      invited();
    };
    /** an invite left for this Google account (Settings → Family → Invite on someone's phone): ask once, then join */
    const invited = async () => {
      let ids = [];
      if (me.idToken && API_URL) {
        try { const r = await postWeb({ invite: { op: 'get', idToken: me.idToken } }); ids = (r && r.ok && r.data && r.data.files) || []; }
        catch (e) { ids = []; }
      }
      for (const id of ids) {
        let info = null;
        try { info = await RPDrive.open(id); } catch (e) { info = null; }       // cancelled, or not shared with this account
        if (info) return askJoin(info);
      }
      // app 2.5: RuPeace can't open a file someone else made until the person picks it in Google's picker
      if (ids.length && RPDrive.features && RPDrive.features.picker) return askJoin({ ids, pick: true });
      startOrJoin();
    };
    /** Google's picker, showing only `ids`: the family file they tap, opened (or a plain error) */
    const pickOpen = async ids => {
      const picked = await RPDrive.pick(ids);
      const id = picked.find(x => ids.indexOf(x) >= 0) || picked[0];
      if (!id) throw new Error('Tap the family file, then Select.');
      return RPDrive.open(id);
    };
    const askJoin = info => {
      const inn = box.show({ hero: 'tall', icon: 'family', body:
        '<p class="hx-t">You’re invited!</p><p class="hx-s">Join ' + (info.pick ? 'your family' : '<b>' + esc(info.name || 'the family') + '</b>') + '?' + (info.owner ? ' Invited by ' + esc(info.owner) + '.' : '') +
        ' You’ll see and add the family’s money together.</p>' +
        (info.pick ? '<div class="hx-feat hx-step"><i>1</i><div><b>Google shows you the family file</b><span>Tap it, then Select. That lets RuPeace open this one file, and nothing else in your Google account.</span></div></div>' : '') +
        '<div class="hx-who"><small>Signed in as</small><b>' + esc(me.email) + '</b></div><p class="hx-err" role="alert"></p><div class="hx-sp"></div>' +
        '<button class="hx-btn hx-pri" type="button" data-yes>' + (info.pick ? 'Join and open the family file' : 'Join the family') + '</button>' +
        '<button class="hx-link" type="button" data-no>Start my own family instead</button>' });
      inn.querySelector('[data-no]').onclick = startOrJoin;
      inn.querySelector('[data-yes]').onclick = async () => {
        box.busy(true); box.err(info.pick ? '' : 'Joining…', true);
        const idToken = me.idToken;
        try {
          const got = info.pick ? await pickOpen(info.ids) : info;
          box.err('Joining…', true);
          await connect(got.id, false, got.name, 'invite');
          postWeb({ invite: { op: 'done', idToken, f: got.id } }).catch(() => {});
        } catch (ex) { box.busy(false); box.err(ex.cancelled ? '' : ex.message); }
      };
    };
    const startOrJoin = () => {
      const inn = box.show({ hero: 'tall', icon: 'family', body:
        '<p class="hx-t">Welcome, ' + esc(firstName(me.name) || '') + '</p><p class="hx-s">Let’s get your family set up. Are you starting fresh or joining in?</p>' +
        '<div class="hx-feats" style="gap:10px">' + choice('data-new', 'plus', 'Start fresh', 'Set up RuPeace for your family', true) +
        choice('data-join', 'key', 'Join in', 'Your family already uses RuPeace', false) + '</div><p class="hx-err" role="alert"></p>' });
      inn.querySelector('[data-new]').onclick = newFamily;
      inn.querySelector('[data-join]').onclick = join;
    };
    const newFamily = () => {
      const inn = box.show({ hero: 'short', icon: 'family', body:
        '<p class="hx-t">Name your family</p><p class="hx-s">It’s shown at the top of RuPeace and on your family file in Drive.</p>' +
        '<form class="hx-in" style="animation:none;gap:12px" novalidate><div class="hx-f"><label for="hxFam">Family name</label><input id="hxFam" maxlength="40" value="' + esc(firstName(me.name) ? firstName(me.name) + '’s family' : 'Our family') + '"></div>' +
        '<p class="hx-err" role="alert"></p><div class="hx-sp"></div><button class="hx-btn hx-pri" type="submit">Create</button></form>' +
        '<button class="hx-link" type="button" data-back>Back</button>' });
      inn.querySelector('[data-back]').onclick = startOrJoin;
      inn.querySelector('form').onsubmit = async e => {
        e.preventDefault();
        const name = inn.querySelector('#hxFam').value.trim() || 'Our family';
        box.busy(true);
        try {
          box.err('Making your family file in Google Drive…', true);
          const id = await RPDrive.create(name, me);
          await connect(id, true, name, 'new');
        } catch (ex) { box.busy(false); if (ex.code === 'full') return storageFull(name); box.err(ex.message); }
      };
    };
    /** Google won't make the family file: this account's storage is full. Start on this phone (moved into Drive once
     *  there's room: bridge-store.js), try again after freeing space, or join a family someone else keeps. */
    const storageFull = async name => {
      let q = null;
      try { q = await RPDrive.quota(); } catch (e) { q = null; }
      const used = q && q.limit ? ' (' + (Math.round(q.usage / 1073741824 * 10) / 10) + ' of ' + (Math.round(q.limit / 1073741824 * 10) / 10) + ' GB used)' : '';
      const inn = box.show({ hero: 'short', icon: 'rupee', body:
        '<p class="hx-t">Your Google storage is full</p><p class="hx-s">Google won’t let RuPeace make your family file while it’s full' + used + '. RuPeace itself needs only a few hundred KB.</p>' +
        '<div class="hx-feats" style="gap:10px">' +
        choice('data-phone', 'phone', 'Start on this phone', 'Use RuPeace now. Your data moves to your Google Drive once there’s space. Not backed up or shared till then.', true) +
        choice('data-again', 'again', 'I’ve freed up space', 'Try making the family file again', false) +
        choice('data-join', 'family', 'Join a family instead', 'Someone with space sets it up and invites you. Uses none of your storage.', false) + '</div>' +
        '<p class="hx-err" role="alert"></p><div class="hx-sp"></div><p class="hx-note">Free up space in Google Drive, Gmail or Photos, or add storage with Google One.</p>' });
      inn.querySelector('[data-join]').onclick = join;
      inn.querySelector('[data-again]').onclick = async () => {
        box.busy(true); box.err('Making your family file in Google Drive…', true);
        try { const id = await RPDrive.create(name, me); await connect(id, true, name, 'new'); }
        catch (ex) { box.busy(false); box.err(ex.code === 'full' ? 'Your Google storage is still full. Free up some space first.' : ex.message); }
      };
      inn.querySelector('[data-phone]').onclick = async () => {
        saveFam({ id: '', local: true, name, email: me.email, person: null, gname: me.name || '', photo: me.photo || '', photoAt: Date.now() });
        App.profile = { name: me.name || '', photo: me.photo || '' };
        B.token = 'drive'; savePerson(null);
        if (B.local) await B.local.clear();
        if (!lockGet()) await pinSetup(box);
        box.close();
        dpending = null;
        done({ id: null });
      };
    };
    const join = () => {
      const inn = box.show({ hero: 'short', icon: 'key', body:
        '<p class="hx-t">Join your family</p><p class="hx-s">Ask whoever set up RuPeace for the join code (Account → Family → Joining with a join code instead) and paste it here.</p>' +
        '<form class="hx-in" style="animation:none;gap:12px" novalidate><div class="hx-f"><label for="hxCode">Join code</label><input id="hxCode" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste the code"></div>' +
        '<p class="hx-err" role="alert"></p><div class="hx-sp"></div><button class="hx-btn hx-pri" type="submit">Join</button></form>' +
        '<button class="hx-link" type="button" data-back>Back</button>' });
      inn.querySelector('[data-back]').onclick = startOrJoin;
      inn.querySelector('form').onsubmit = e => {
        e.preventDefault();
        const code = inn.querySelector('#hxCode').value.trim().replace(/^.*\/d\/([\w-]+).*$/, '$1');
        if (/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/i.test(code)) { box.err('That’s the short family code, for RuPeace support. Ask for the join code instead.'); return; }
        if (code.length < 20) { box.err('That code looks too short. Copy the whole code.'); return; }
        box.busy(true); box.err('Joining…', true);
        connect(code, false, undefined, 'code').catch(async ex => {
          // app 2.5: a file someone else made opens only after the person picks it in Google's picker
          if (needsPick(ex)) {
            try { const got = await pickOpen([code]); return await connect(got.id, false, got.name, 'code'); }
            catch (e2) { ex = e2; }
          }
          box.busy(false); box.err(ex.cancelled ? '' : ex.message);
        });
      };
    };
    const go = fn => fn().catch(ex => { startOrJoin(); box.err(ex.message); });
    /** this phone joins family file `id`: a first copy, this person found by their Google email (or added), the PIN */
    const connect = async (id, owner, famName, how) => {
      const info = await RPDrive.open(id);
      if (!info.moved) step(2, famName || info.name);
      if (info.moved) {                                               // the family moved to a new, locked file: that one
        try { await RPDrive.follow(id, info.moved); }
        catch (e) {
          if (!needsPick(e)) throw e;
          box.err('The family data is now locked. Google shows you the family file: tap it, then Select.', true);
          await pickOpen([info.moved]);
          await RPDrive.follow(id, info.moved).catch(() => {});
        }
        return connect(info.moved, owner, famName, 'moved');
      }
      if (info.locked && RPDrive.unlockKey) {                         // a locked family: a family phone lets this one in
        try { await B.letMeIn(box, id, info, me); }
        catch (ex) {
          if (!ex.other) throw ex;
          try { await RPDrive.signOut(); } catch (e) { /* signed out here either way */ }
          me = null; box.busy(false); welcome();
          return new Promise(() => {});                                // the sign-in starts again from the welcome
        }
      }
      if (!box.querySelector('[data-steps]')) step(2, famName || info.name);       // after "Almost in" (a locked family)
      const first = await RPDrive.call(id, 'POST', '/api/sync', { device: 'setup-' + uid(), since: 0, changes: [] }, null);
      if (!first.ok) throw new Error(first.error);
      const people = ((first.data.tables || {}).people || []);
      // which family file this phone opened, and how (core/applog.js famfile): after a reinstall it has no note of its file
      if (App.applog) { try { App.applog.log('famfile', { x: how || '', files: found, entries: ((first.data.tables || {}).entries || []).length, people: people.length, file: App.applog.code(String(id)) }); } catch (e) { /* never stops the sign-in */ } }
      let p = people.find(x => sameMail(x.email, me.email));
      if (!p && owner && people.length) p = people.find(x => /^self$/i.test(x.relation || '')) || null;     // brought over: that is me
      let pid = p ? p.id : null;
      const now = new Date().toISOString();
      const marks = p && !owner && !p.joined && !/^self$/i.test(p.relation || '');   // the family's own Self has nothing to join
      if (marks) {                                                   // they were invited (or added) here: now they have joined
        const j = await RPDrive.call(id, 'POST', '/api/sync', { device: 'setup-' + uid(), since: first.data.seq || 0, changes: [{ cid: uid(), at: now,
          table: 'people', key: p.id, before: p, after: Object.assign({}, p, { joined: now }) }] }, null);
        if (!j.ok) console.warn('joined mark', j.error);
      }
      if (!pid) {
        const add = await RPDrive.call(id, 'POST', '/api/sync', { device: 'setup-' + uid(), since: first.data.seq || 0, changes: [{ cid: uid(), at: new Date().toISOString(),
          table: 'people', key: -1, before: null, after: { id: -1, name: me.name || firstName(me.email), relation: owner ? 'Self' : 'Other', email: me.email, earns: owner ? 1 : 0, active: 1, sort: 0, joined: owner ? '' : now } }] }, null);
        if (!add.ok) throw new Error(add.error);
        pid = add.data.idmap && add.data.idmap.people ? add.data.idmap.people['-1'] : null;
        if (!pid) throw new Error('Could not add you to the family. Try again.');
      }
      saveFam({ id, name: famName || info.name, email: me.email, person: pid, gname: me.name || '', photo: me.photo || '', photoAt: Date.now() });
      App.profile = { name: me.name || '', photo: me.photo || '' };
      B.token = 'drive'; savePerson(pid);
      if (B.local) await B.local.clear();
      // the family as just read is this phone's first copy (bridge-copy.js firstPull), so a big family file is not read
      // a second time; not when this step wrote to the file, and not for an empty family (the backups offer decides)
      const t = first.data.tables || {};
      B.firstCopy = p && !marks && ((t.entries || []).length || (t.accounts || []).length)
        ? { fam: id, person: pid, data: first.data, at: Date.now() } : null;
      if (!lockGet()) { step(3, famName || info.name); await wait(450); await pinSetup(box); }   // a tick, then the PIN
      box.close();
      dpending = null;
      done({ id: pid });
      return pid;
    };
    welcome();
  });
  return dpending;
}
B.inSignIn = () => !!dpending;                   // the away-lock waits for this (bridge-lock.js)

B.driveSignIn = driveSignIn;
})();
