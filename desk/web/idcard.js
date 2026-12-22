/* vantage id cards: a window on %id by ~nolset (github.com/GlueWear/id).
   shows your card, looks up others and handles exchanges; writing your card and
   live passes stay in the ID app, which checks every field. */
'use strict';
SYS.idcard = { title: 'ID', icon: 'idcard', w: 820, h: 580 };

const IDC = { ok: false, off: null, mine: null, book: {}, seen: {}, img: {} };
const idAct = (k, v) => CH.poke('id', 'id-action', { [k]: v });
const idPic = v => typeof v === 'string' && /^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/.test(v) ? v : null;
const idSig = v => { const m = /^data:image\/svg\+xml;base64,([A-Za-z0-9+/]+=*)$/.exec(v || ''); return idPic(v) || (m && !/<(?!\/?(svg|path)\b)|\bon\w+=|href/i.test(atob(m[1])) ? v : null); }; // drawn in an <img>, which runs nothing
const idVal = (ls, k) => { const l = ls.find(x => x.key === k); return l ? l.value : ''; };
const idName = ls => [idVal(ls, 'first'), idVal(ls, 'middle'), idVal(ls, 'last')].filter(Boolean).join(' ') || idVal(ls, 'name') || idVal(ls, 'preferred');
const ID_LBL = { first: 'First name', middle: 'Middle name', last: 'Last name', name: 'Name', preferred: 'Goes by', born: 'Born', sex: 'Sex', height: 'Height', weight: 'Weight', eyes: 'Eyes', hair: 'Hair', blood: 'Blood type', donor: 'Donor', street: 'Street', street2: 'Street 2', city: 'City', region: 'Region', postal: 'Postal code', country: 'Country', phone: 'Phone', email: 'Email', website: 'Website', emergency: 'Emergency' };
const ID_PICS = ['photo', 'thumb', 'photo2', 'sig'];

function idFact(d) {
  if (d.init) { IDC.mine = d.init.mine; IDC.book = Object.fromEntries((d.init.book || []).map(e => [e.who, e])); }
  if (d.mine) {
    const had = new Set(((IDC.mine && IDC.mine.inbox) || []).map(x => x.who)), fresh = d.mine.inbox.filter(x => !had.has(x.who));
    IDC.mine = d.mine;
    if (!S.L.prefs.dnd) fresh.forEach(x => richToast('sys:idcard', shortShip(x.who) + (x.two ? ' offers to exchange private details' : ' asks to see your private details'), () => openSys('idcard', { ship: x.who }), 'View', 9000));
  }
  if (d.entry) { IDC.book[d.entry.who] = d.entry; if (d.entry.fresh && IDC.seen[d.entry.who]) idFetch(d.entry.who); }
  if (d.gone) { delete IDC.book[d.gone]; delete IDC.seen[d.gone]; }
  if (d.got && d.got.mode === 'full') { const s = IDC.seen[d.got.who] || (IDC.seen[d.got.who] = {}); Object.assign(s, { lines: d.got.lines, hidden: d.got.hidden, ask: d.got.ask, pic: d.got.pic && d.got.pic.hash, state: 'ok' }); }
  if (d.pic && d.pic.full) IDC.img[d.pic.hash] = idPic(d.pic.full);
  if (d.more && IDC.seen[d.more.who]) IDC.seen[d.more.who].more = d.more.pics;
  if (d.img) IDC.img[d.img.hash] = d.img.key === 'sig' ? idSig(d.img.data) : idPic(d.img.data);
  emit('idcard');
}
async function idFetch(who) {
  const s = IDC.seen[who] || (IDC.seen[who] = {});
  if (!s.lines) s.state = 'wait';
  emit('idcard');
  const n = s.try = (s.try || 0) + 1, was = s.lines;
  setTimeout(() => { if (s.try === n && s.state === 'wait') { s.state = 'off'; emit('idcard'); } }, 15000);
  try {
    if (!IDC.book[who]) await idAct('look', { who });
    await idAct('fetch', { who, mode: 'full', have: s.pic && IDC.img[s.pic] ? s.pic : '0v0' });
    await idAct('more', { who, have: (s.more || []).filter(m => IDC.img[m.hash]).map(m => m.hash) });
  } catch { if (!was) { s.state = 'off'; emit('idcard'); } }
}
/* follow %id whenever it's on the ship, for offers that arrive while you do other things */
function idWatch() {
  const on = !!(S.byDesk.id && S.byDesk.id.zest === 'live');
  if (on === IDC.ok) return;
  IDC.ok = on;
  if (on) IDC.off = CH.watch('id', '/ui', idFact, () => { IDC.ok = false; IDC.off = null; });
  else { IDC.off && IDC.off(); IDC.off = IDC.mine = null; IDC.book = {}; IDC.seen = {}; }
  emit('idcard');
}
on('desks', idWatch);

function idCardEl({ who, lines, pics, mine }) {
  const nm = idName(lines), goes = idVal(lines, 'preferred'), rows = lines.filter(l => !ID_PICS.includes(l.key) && !['first', 'middle', 'last', 'name', 'preferred'].includes(l.key));
  const val = l => /^https?:\/\/[^\s]+$/i.test(l.value) ? h('a', { href: l.value, target: '_blank', rel: 'noopener noreferrer' }, l.value) : l.value;
  const dot = l => mine ? h('button', { class: 'chip ' + (l.pub ? 'ok' : 'warn'), title: l.pub ? 'Anyone can see this' : 'Only ships you exchange with', onclick: () => flip([l]) }, l.pub ? 'public' : 'private') : l.pub ? null : h('span', { class: 'chip acc', title: 'Shared with you' }, 'shared');
  const flip = async ls => {
    const pub = !ls[0].pub, keys = new Set(ls.map(l => l.key));
    if (pub && !await confirmAct(`Show ${ls.map(l => (l.label || ID_LBL[l.key] || l.key).toLowerCase()).join(', ')} to anyone who looks you up?`)) return;
    try { await idAct('save', { lines: IDC.mine.lines.map(l => ({ key: l.key, label: l.label, value: l.value, pub: keys.has(l.key) ? pub : l.pub })) }); } catch { toast('Not saved', 'bad'); }
  };
  const names = lines.filter(l => ['first', 'middle', 'last', 'name', 'preferred'].includes(l.key)), photo = lines.filter(l => l.key === 'photo' || l.key === 'thumb');
  return h('div', { class: 'idc' },
    h('div', { class: 'idt' },
      pics.photo ? h('img', { class: 'idp', src: pics.photo, alt: '' }) : h('div', { class: 'idp none' }, icon('users')),
      h('div', { class: 'grow', style: { minWidth: 0 } }, h('h2', null, nm || shortShip(who)), goes && goes !== nm ? h('div', { class: 'dim' }, goes) : null,
        h('div', { class: 'mono dim ell', title: who }, who),
        mine ? h('div', { class: 'acts' }, names.length ? h('span', { class: 'row' }, 'Name', dot({ ...names[0], label: 'your name' })) : null, photo.length ? h('span', { class: 'row' }, 'Photo', h('button', { class: 'chip ' + (photo[0].pub ? 'ok' : 'warn'), onclick: () => flip(photo) }, photo[0].pub ? 'public' : 'private')) : null) : null,
        pics.sig ? h('img', { class: 'idsig', src: pics.sig, alt: 'Signature' }) : null),
      pics.photo2 ? h('img', { class: 'idp two', src: pics.photo2, alt: '' }) : null),
    rows.length ? h('div', null, rows.map(l => h('div', { class: 'f' }, h('span', null, l.label || ID_LBL[l.key] || l.key), h('span', null, val(l)), dot(l) || h('span')))) : null);
}

VIEWS.idcard = (root, w) => {
  const st = { who: (w.opts && w.opts.ship) || null, asked: false };
  const pane = h('div', { class: 'pane' }); root.append(pane);
  const q = h('input', { class: 'inp', placeholder: '~ship', autocapitalize: 'off', spellcheck: 'false', onkeydown: e => {
    if (e.key !== 'Enter') return;
    let s = q.value.trim().toLowerCase(); if (s && s[0] !== '~') s = '~' + s;
    if (!/^~([a-z]{3}|[a-z]{6}(-[a-z]{6}){0,3}(--[a-z]{6}(-[a-z]{6}){3})?)$/.test(s)) return toast('Not a ship name', 'bad');
    q.value = ''; pick(s === S.vitals.ship ? null : s);
  } });
  const list = h('div', { class: 'slist' }), main = h('div', { class: 'main' }), split = h('div', { class: 'split strip' }, h('div', { class: 'side' }, q, list), main);
  const pick = who => { st.who = who; if (who) idFetch(who); draw(); };
  const act = (label, k, v, cls, ask) => h('button', { class: 'btn ' + (cls || ''), onclick: async e => { if (ask && !await confirmAct(ask)) return; e.target.disabled = true; try { await idAct(k, v); if (k === 'forget') st.who = null; } catch { toast('Your ship refused that', 'bad'); } draw(); } }, label);
  const drawIn = () => {
    const m = IDC.mine;
    if (!IDC.ok) return clear(pane, h('div', { class: 'empty' }, 'ID, by ~nolset: an identity card kept on your ship', h('div', { style: { marginTop: '10px' } }, h('button', { class: 'btn pri', onclick: async e => { e.target.disabled = true; e.target.textContent = 'Installing'; try { await post('/install/~nolset/id'); [4e3, 1e4, 2e4, 4e4, 8e4].forEach(x => setTimeout(loadDesks, x)); } catch { toast('Could not install', 'bad'); draw(); } } }, 'Install'))));
    if (!split.isConnected) clear(pane, split);
    if (!m) return clear(main, h('div', { class: 'empty' }, 'Loading'));
    if (st.who && !st.asked) { st.asked = true; idFetch(st.who); }
    const mut = new Set(m.mutual), offers = new Set(m.offers.map(o => o.who)), inbox = new Map(m.inbox.map(i => [i.who, i])), blocked = new Set(m.blocked), allowed = new Set(m.allowed);
    const others = [...new Set([...inbox.keys(), ...m.mutual, ...offers, ...m.allowed, ...Object.keys(IDC.book), ...(st.who ? [st.who] : [])])];
    const at = scrollOf(pane);
    clear(list, h('div', { class: 'si' + (!st.who ? ' on' : ''), onclick: () => pick(null) }, icon('idcard'), h('span', { class: 'n' }, 'My ID')),
      others.map(o => h('div', { class: 'si' + (st.who === o ? ' on' : ''), title: o, onclick: () => pick(o) }, h('span', { class: 'dot ' + (inbox.has(o) ? 'warn' : mut.has(o) ? 'ok' : '') }), h('span', { class: 'n mono' }, shortShip(o)), inbox.has(o) ? h('span', { class: 'badge' }, '1') : null)));
    const b = h('div', { class: 'scroll' }), who = st.who;
    if (!who) {
      const p = k => { const l = m.lines.find(x => x.key === k); return l ? (k === 'sig' ? idSig(l.value) : idPic(l.value)) : null; };
      clear(main, h('div', { class: 'fhead' }, h('span', { class: 'mono grow' }, m.lines.length ? m.lines.filter(l => l.pub && l.key !== 'thumb').length + ' public · ' + m.lines.filter(l => !l.pub && l.key !== 'thumb').length + ' private' : ''), h('button', { class: 'btn', onclick: () => openApp('id') }, icon('edit'), 'Edit'), h('button', { class: 'btn', onclick: () => openApp('id') }, icon('pop'), 'Show ID')), b);
      add(b, m.lines.length ? idCardEl({ who: S.vitals.ship, lines: m.lines, pics: { photo: p('photo'), photo2: p('photo2'), sig: p('sig') }, mine: true }) : h('div', { class: 'empty' }, 'Your ID is blank', h('div', { style: { marginTop: '10px' } }, h('button', { class: 'btn pri', onclick: () => openApp('id') }, 'Fill it in'))));
    } else {
      const s = IDC.seen[who] || {}, pk = k => { const x = (s.more || []).find(z => z.key === k); return x ? IDC.img[x.hash] : null; }, inb = inbox.get(who);
      clear(main, h('div', { class: 'fhead', style: { flexWrap: 'wrap' } }, h('span', { class: 'mono grow ell' }, shortShip(who)),
        inb ? [act(inb.two ? 'Accept & exchange' : 'Accept', 'allow', { who }, 'pri', inb.two ? `Exchange private details with ${who}? You each see the other's whole ID.` : `Show ${who} your whole ID?`), act('Deny', 'decline', { who })] :
          mut.has(who) || allowed.has(who) ? act(mut.has(who) ? 'End exchange' : 'Stop sharing', 'revoke', { who }, 'danger', `Stop sharing with ${who}? They keep whatever they already saw.`) :
            offers.has(who) ? act('Cancel offer', 'cancel', { who }) : blocked.has(who) ? null : act('Offer exchange', 'ask', { who, note: '' }, '', `Offer to exchange private details with ${who}? If they accept, you each see the other's whole ID.`),
        S.byDesk.groups ? h('button', { class: 'btn ib', title: 'Message', onclick: () => openConvo(who) }, icon('msg')) : null,
        h('button', { class: 'btn ib', title: 'More', onclick: e => { const r = e.currentTarget.getBoundingClientRect(), go = (k, d) => idAct(k, { who }).then(() => { if (d) st.who = null; draw(); }, () => toast('Your ship refused that', 'bad')); menu(r.left, r.bottom + 2, [{ label: 'Check again', icon: 'refresh', on: () => idFetch(who) }, blocked.has(who) ? { label: 'Unblock', icon: 'check', on: () => go('unblock') } : { label: 'Block', icon: 'eyeoff', on: async () => { if (await confirmAct(`Block ${who}? Any exchange with them ends.`)) go('block'); } }, IDC.book[who] ? { label: 'Forget', icon: 'x', on: () => go('forget', true) } : null].filter(Boolean)); } }, icon('dots'))), b);
      add(b, s.lines ? [idCardEl({ who, lines: s.lines, pics: { photo: s.pic && IDC.img[s.pic], photo2: pk('photo2'), sig: pk('sig') } }), s.hidden ? h('div', { class: 'pad dim' }, s.hidden + ' private') : !s.lines.length ? h('div', { class: 'empty' }, 'Nothing public') : null] : h('div', { class: 'empty' }, s.state === 'off' ? ['Offline, or doesn’t have ID', h('div', { style: { marginTop: '10px' } }, h('button', { class: 'btn', onclick: () => idFetch(who) }, 'Try again'))] : 'Asking ' + shortShip(who)));
    }
    at();
  };
  const draw = () => { try { drawIn(); } catch (e) { console.error(e); clear(main, h('div', { class: 'empty' }, 'Could not show this ID')); } };
  w.layers = () => st.who ? [() => pick(null)] : [];
  w.onOpts = o => { if (o.ship) pick(o.ship); };
  const off = on('idcard', draw), off2 = on('desks', () => { if (!IDC.ok) draw(); });
  idWatch(); draw();
  return () => { off(); off2(); };
};
