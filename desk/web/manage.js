/* running a group from Messages: its channels, members, roles and entrance. everything is a
   poke to our own %groups or %channels, which passes it to the group's host. the host decides,
   so nothing counts as done until the group itself says so. Loaded after messages.js */
'use strict';

const hostOf = f => f.split('/')[0], chanHost = n => n.split('/')[1];
function runsGroup(f, ship) {
  const g = f && M.groups[f]; if (!g) return false;
  if (hostOf(f) === ship) return true;
  const s = (g.seats || {})[ship]; return !!s && (s.roles || []).some(r => (g.admins || []).includes(r));
}
const canRun = f => runsGroup(f, our());
const groupPoke = (f, act) => CH.poke('groups', 'group-action-4', { group: { flag: f, 'a-group': act } });
const metaOf = (title, description = '', old = {}) => ({ title, description, image: old.image || '', cover: old.cover || '' });
/* a description may be Tlon's own {"description": …} json */
function descOf(meta) {
  const d = (meta && meta.description) || ''; if (d[0] !== '{') return d;
  try { const j = JSON.parse(d); return typeof j.description === 'string' ? j.description : ''; } catch { return d; }
}
const redesc = (meta, text) => { const d = (meta && meta.description) || ''; if (d[0] !== '{') return text; try { return JSON.stringify({ ...JSON.parse(d), description: text }); } catch { return text; } };

/* open over a Messages window. → close */
function manageGroup(pane, f, opts = {}) {
  const st = { tab: opts.tab || 'channels', edit: opts.edit || null, q: '', busy: false };
  const el = h('div', { class: 'gadm' }), g = () => M.groups[f];
  const close = () => { off(); el.remove(); opts.done && opts.done(); };
  const redraw = () => { if (!st.edit && !el.contains(document.activeElement && document.activeElement.closest('input, textarea'))) draw(); };
  const off = on('msg', redraw);
  const roleName = r => ((g().roles[r] || {}).title) || r;

  /* do it, then wait until the group shows it */
  async function change(go, shown, after) {
    if (st.busy) return false;
    st.busy = true; el.classList.add('busy');
    let how = 'no';
    try {
      await go(); how = 'late';
      for (let i = 0; i < 16; i++) {
        try { M.groups[f] = await scry('groups', '/v3/groups/' + f); if (shown(M.groups[f])) { how = 'yes'; break; } } catch { }
        await new Promise(r => setTimeout(r, i < 4 ? 200 : 600));
      }
      if (how === 'yes' && after) await after();
    } catch { how = 'no'; }
    st.busy = false; el.classList.remove('busy');
    if (how === 'yes') { st.edit = null; emit('msg'); }
    else toast(how === 'no' ? 'Not changed' : hostOf(f) === our() ? 'That didn’t take' : 'No word from ' + shortShip(hostOf(f)) + ' yet. It may still go through', 'bad');
    draw(); return how === 'yes';
  }

  /* pieces */
  // a label hands clicks to the first button in it, so only for a single box
  const field = (l, e) => h(/INPUT|SELECT/.test(e.tagName) ? 'label' : 'div', { class: 'gaf' }, h('span', { class: 'lbl' }, l), e);
  const inp = (v, at) => h('input', { class: 'inp', value: v || '', ...at });
  function pickRoles(now, none) { // nothing picked: everyone
    const set = new Set(now), box = h('div', { class: 'garoles' });
    const show = () => clear(box, h('button', { type: 'button', class: 'gar' + (set.size ? '' : ' on'), onclick: () => { set.clear(); show(); } }, none),
      Object.keys(g().roles).map(r => h('button', { type: 'button', class: 'gar' + (set.has(r) ? ' on' : ''), onclick: () => { set.has(r) ? set.delete(r) : set.add(r); show(); } }, roleName(r))));
    show(); return { el: box, get: () => [...set] };
  }
  const form = (title, fields, save, extra) => {
    const e = h('form', { class: 'gaform', onsubmit: x => { x.preventDefault(); save(); } }, h('h3', null, title), fields,
      h('div', { class: 'row' }, extra, h('span', { class: 'grow' }), h('button', { type: 'button', class: 'btn', onclick: () => { st.edit = null; draw(); } }, 'Cancel'), h('button', { class: 'btn pri' }, 'Save')));
    setTimeout(() => { const i = $('input', e); if (i && !inMobile()) i.focus(); }); return e;
  };
  const diff = (a, b) => a.filter(x => !b.includes(x)), same = (a, b) => !diff(a, b).length && !diff(b, a).length;

  /* ---------- channels ---------- */
  function channels() {
    const gr = g(), order = (gr['section-order'] || []).flatMap(s => ((gr.sections || {})[s] || {}).order || []);
    const ns = [...new Set([...order, ...Object.keys(gr.channels)])].filter(n => gr.channels[n]);
    return [h('div', { class: 'row gatop' }, h('span', { class: 'grow' }), h('button', { class: 'btn pri', onclick: () => { st.edit = { chan: null }; draw(); } }, icon('plus'), 'New channel')),
      h('div', { class: 'galist' }, ns.map(n => {
        const c = gr.channels[n];
        return h('button', { class: 'garow', onclick: () => editChan(n) }, h('span', { class: 'kic' }, KICON[kindOf(n)] || '?'), h('span', { class: 'grow gat' }, h('b', null, (c.meta && c.meta.title) || n), h('small', null, 'on ' + shortShip(chanHost(n)))),
          (c.readers || []).length ? h('span', { class: 'chip' }, c.readers.map(roleName).join(', ')) : null, icon('edit'));
      }))];
  }
  async function editChan(n) {
    if (st.busy) return;
    let writers = null; // null: we aren't in it, so we can't see them
    try { writers = (await scry('channels', `/v5/${n}/perm`)).writers || []; } catch { }
    st.edit = { chan: n, writers }; draw();
  }
  function chanForm() {
    const { chan: n, writers } = st.edit, gr = g(), c = n && gr.channels[n];
    if (n && !c) { st.edit = null; return channels(); }
    let kind = 'chat';
    const kinds = h('div', { class: 'seg' }), showK = () => clear(kinds, [['chat', 'Chat'], ['diary', 'Notebook'], ['heap', 'Gallery']].map(([k, l]) => h('button', { type: 'button', class: k === kind ? 'on' : '', onclick: () => { kind = k; showK(); } }, l)));
    showK();
    const secs = Object.entries(gr.sections || {}), title = inp(c && c.meta.title, { maxLength: 100 }), desc = inp(c && descOf(c.meta), { maxLength: 300 });
    const read = pickRoles(c ? c.readers : [], 'Everyone'), write = pickRoles(writers || [], 'Everyone who can read');
    const sec = h('select', { class: 'inp' }, secs.map(([id, s]) => h('option', { value: id, selected: c ? c.section === id : id === 'default' }, (s.meta && s.meta.title) || id)));
    const save = async () => {
      const t = title.value.trim(), rs = read.get(), ws = write.get(), s = sec.value || 'default'; if (!t) return toast('Needs a title', 'bad');
      // whoever can write has to be able to read it, or the host takes their pen away
      if (rs.length && ws.some(r => !rs.includes(r))) return toast('Roles that can write must be able to read', 'bad');
      if (n) {
        const wd = writers ? [diff(ws, writers), diff(writers, ws)] : [[], []];
        await change(async () => {
          await groupPoke(f, { channel: { nest: n, 'a-channel': { edit: { ...c, section: s, readers: rs, meta: metaOf(t, redesc(c.meta, desc.value.trim()), c.meta) } } } });
          if (wd[0].length) await chanPoke(n, { 'add-writers': wd[0] });
          if (wd[1].length) await chanPoke(n, { 'del-writers': wd[1] });
        }, x => { const y = x.channels[n]; return y && y.meta.title === t && same(y.readers, rs) && y.section === s; }, async () => {
          if (!wd[0].length && !wd[1].length) return;
          for (let i = 0; i < 12; i++) { if (same((await scry('channels', `/v5/${n}/perm`)).writers || [], ws)) return; await new Promise(r => setTimeout(r, 500)); }
          toast('No word from ' + shortShip(chanHost(n)) + ' yet about who can write', 'bad');
        });
      } else {
        const name = 'v' + rid(), nest = `${kind}/${our()}/${name}`;
        const ok = await change(() => CH.poke('channels', 'channel-action-2', { create: { kind, name, group: f, title: t, description: desc.value.trim(), meta: null, readers: rs, writers: ws } }),
          x => !!x.channels[nest], () => groupPoke(f, { channel: { nest, 'a-channel': { edit: { ...g().channels[nest], section: s, join: true } } } })); // new members start in it
        if (ok) toast('Channel made', 'ok');
      }
    };
    const del = n && h('button', { type: 'button', class: 'btn danger', onclick: async () => { if (await confirmAct(`Delete ${c.meta.title || n} for everyone in the group?`)) change(() => groupPoke(f, { channel: { nest: n, 'a-channel': { del: null } } }), x => !x.channels[n]); } }, 'Delete');
    return form(n ? 'Edit channel' : 'New channel', [n ? null : field('Kind', kinds), field('Title', title), field('Description', desc), field('Can read', read.el),
      n && !writers ? field('Can write', h('span', { class: 'faint' }, 'Join the channel to change this')) : field('Can write', write.el), secs.length > 1 ? field('Section', sec) : null,
      field('Lives on', h('span', { class: 'mono' }, n ? chanHost(n) : our()))], save, del);
  }

  /* ---------- members ---------- */
  function members() {
    const gr = g(), ad = gr.admissions || {}, me = our(), hosts = new Set(Object.keys(gr.channels).map(chanHost)), ask = Object.keys(ad.requests || {}), banned = ((ad.banned || {}).ships) || [];
    const who = inp('', { placeholder: '~ship', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' });
    const invite = async () => {
      const s = '~' + who.value.trim().toLowerCase().replace(/^~/, ''); if (!new RegExp('^' + SHIPRX + '$').test(s) || s === me) return toast('That isn’t a ship to invite', 'bad');
      if (gr.seats[s]) return toast(nick(s) + ' is already here', 'bad');
      try { await CH.poke('groups', 'group-action-4', { invite: { flag: f, ships: [s], 'a-invite': { token: null, note: null } } }); who.value = ''; toast('Invited ' + shortShip(s), 'ok'); } catch { toast('Not invited', 'bad'); }
    };
    const filt = inp(st.q, { class: 'inp grow', placeholder: 'Filter', oninput: () => { st.q = filt.value.trim().toLowerCase(); list(); } });
    const rows = h('div', { class: 'galist' });
    const seat = (s, act) => ({ seat: { ships: [s], 'a-seat': act } }), ban = (s, k) => ({ entry: { ban: { [k]: [s] } } });
    const seatMenu = (s, x, y) => {
      const mine = (gr.seats[s] || {}).roles || [], host = s === hostOf(f), boss = runsGroup(f, s), top = me === hostOf(f);
      menu(x, y, [{ head: nick(s) }, ...Object.keys(gr.roles).map(r => ({ label: roleName(r), icon: mine.includes(r) ? 'check' : null, on: async () => {
        const has = mine.includes(r); if (has && s === me && gr.admins.includes(r) && !host && !await confirmAct(`Give up ${roleName(r)}? You may not be able to manage the group after.`)) return;
        change(() => groupPoke(f, seat(s, { [has ? 'del-roles' : 'add-roles']: [r] })), z => ((z.seats[s] || {}).roles || []).includes(r) !== has);
      } })), ...(s === me || host ? [] : ['-',
        { label: hosts.has(s) ? 'Hosts a channel, can’t be removed' : 'Remove from group', icon: 'x', disabled: hosts.has(s), danger: true, on: async () => { if (await confirmAct(`Remove ${s} from the group?`)) change(() => groupPoke(f, seat(s, { del: null })), z => !z.seats[s]); } },
        { label: boss && !top ? 'Only the host can ban an admin' : 'Ban', icon: 'x', disabled: hosts.has(s) || boss && !top, danger: true, on: async () => { if (await confirmAct(`Ban ${s}? They’re removed and can’t come back until you lift it.`)) change(() => groupPoke(f, ban(s, 'add-ships')), z => z.admissions.banned.ships.includes(s) && !z.seats[s]); } }])]);
    };
    const list = () => {
      const all = Object.entries(gr.seats).filter(([s]) => !st.q || (s + ' ' + nick(s)).toLowerCase().includes(st.q)).sort(([a], [b]) => runsGroup(f, b) - runsGroup(f, a) || (nick(a).toLowerCase() < nick(b).toLowerCase() ? -1 : 1));
      clear(rows, all.slice(0, 200).map(([s, x]) => h('button', { class: 'garow', title: s, onclick: e => { const r = e.currentTarget.getBoundingClientRect(); seatMenu(s, r.right - 220, r.bottom); } }, avatar(s, 'sm'), h('span', { class: 'grow gat' }, h('b', null, nick(s)), nick(s) !== shortShip(s) ? h('small', null, shortShip(s)) : null),
        s === hostOf(f) ? h('span', { class: 'chip acc' }, 'Host') : null, (x.roles || []).map(r => h('span', { class: 'chip' }, roleName(r))), icon('dots'))),
        all.length > 200 ? h('div', { class: 'empty' }, all.length - 200 + ' more. Filter to find them') : !all.length ? h('div', { class: 'empty' }, 'No matches') : null);
    };
    list(); meet([...Object.keys(gr.seats).slice(0, 200), ...ask, ...banned]);
    const answer = (s, how) => change(() => groupPoke(f, { entry: { ask: { ships: [s], 'a-ask': how } } }), z => !(z.admissions.requests || {})[s]);
    return [h('div', { class: 'row gatop' }, filt, h('form', { class: 'row', onsubmit: e => { e.preventDefault(); invite(); } }, who, h('button', { class: 'btn' }, 'Invite'))),
      ask.length ? [h('div', { class: 'lbl gah' }, 'Asking to join'), h('div', { class: 'galist' }, ask.map(s => h('div', { class: 'garow' }, avatar(s, 'sm'), h('b', { class: 'grow', title: s }, nick(s)), h('button', { class: 'btn pri', onclick: () => answer(s, 'approve') }, 'Let in'), h('button', { class: 'btn', onclick: () => answer(s, 'deny') }, 'No'))))] : null,
      h('div', { class: 'lbl gah' }, Object.keys(gr.seats).length + ' members'), rows,
      banned.length ? [h('div', { class: 'lbl gah' }, 'Banned'), h('div', { class: 'galist' }, banned.map(s => h('div', { class: 'garow' }, avatar(s, 'sm'), h('b', { class: 'grow', title: s }, nick(s)), h('button', { class: 'btn', onclick: () => change(() => groupPoke(f, ban(s, 'del-ships')), z => !z.admissions.banned.ships.includes(s)) }, 'Lift'))))] : null];
  }

  /* ---------- roles ---------- */
  function roles() {
    const gr = g(), n = r => Object.values(gr.seats).filter(s => (s.roles || []).includes(r)).length;
    return [h('div', { class: 'row gatop' }, h('span', { class: 'grow' }), h('button', { class: 'btn pri', onclick: () => { st.edit = { role: null }; draw(); } }, icon('plus'), 'New role')),
      h('div', { class: 'galist' }, Object.entries(gr.roles).map(([r, m]) => h('button', { class: 'garow', onclick: () => { st.edit = { role: r }; draw(); } }, h('span', { class: 'grow gat' }, h('b', null, m.title || r), h('small', null, m.description || '')), gr.admins.includes(r) ? h('span', { class: 'chip acc' }, 'Runs the group') : null, h('span', { class: 'faint mono' }, n(r)), icon('edit'))))];
  }
  function roleForm() {
    const r = st.edit.role, gr = g(), m = r ? gr.roles[r] : {}; if (!m) { st.edit = null; return roles(); }
    const title = inp(m.title, { maxLength: 60 }), desc = inp(m.description, { maxLength: 200 }), top = our() === hostOf(f), was = !!r && gr.admins.includes(r);
    const boss = h('input', { type: 'checkbox', checked: was, disabled: !top || r === 'admin' });
    const role = (id, a) => groupPoke(f, { role: { roles: [id], 'a-role': a } });
    const save = async () => {
      const t = title.value.trim(); if (!t) return toast('Needs a name', 'bad');
      let id = r; if (!id) { const base = t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+|-+$/g, '') || 'role'; id = base; for (let i = 2; gr.roles[id]; i++) id = base + '-' + i; }
      const now = boss.checked, meta = metaOf(t, desc.value.trim(), m);
      if (now && !was && !await confirmAct(`Everyone with ${t} will be able to manage the group. Go ahead?`)) return;
      change(async () => { await role(id, r ? { edit: meta } : { add: meta }); if (now !== was) await role(id, now ? { 'set-admin': null } : { 'del-admin': null }); }, x => x.roles[id] && x.roles[id].title === t && x.roles[id].description === meta.description && x.admins.includes(id) === now);
    };
    const del = r && r !== 'admin' && h('button', { type: 'button', class: 'btn danger', onclick: async () => {
      const only = Object.values(gr.channels).filter(c => same(c.readers || [], [r])).map(c => c.meta.title);
      if (await confirmAct(`Delete the role ${m.title || r}?` + (only.length ? ` ${only.join(', ')} can be read by this role only, and may open up to everyone.` : ''))) change(() => role(r, { del: null }), x => !x.roles[r]);
    } }, 'Delete');
    return form(r ? 'Edit role' : 'New role', [field('Name', title), field('Description', desc), h('label', { class: 'gack' }, boss, 'Can manage the group', top ? null : h('span', { class: 'faint' }, ' · only ' + shortShip(hostOf(f)) + ' can change this'))], save, del);
  }

  /* ---------- the group itself ---------- */
  function settings() {
    const gr = g(), title = inp(gr.meta.title, { maxLength: 100 }), desc = inp(descOf(gr.meta), { maxLength: 500 }), img = inp(gr.meta.image, { placeholder: 'https://', spellcheck: 'false' });
    const PRIV = [['public', 'Public', 'Anyone can find it and join'], ['private', 'Private', 'Anyone can find it, but has to ask'], ['secret', 'Secret', 'Invited ships only']], now = (gr.admissions || {}).privacy;
    const meta = () => ({ ...gr.meta, title: title.value.trim(), description: redesc(gr.meta, desc.value.trim()), image: img.value.trim() });
    const save = () => { const m = meta(); if (!m.title) return toast('Needs a title', 'bad'); if (m.image && !/^https:\/\//.test(m.image)) return toast('The picture needs an https:// address', 'bad'); change(() => groupPoke(f, { meta: m }), x => ['title', 'description', 'image'].every(k => x.meta[k] === m[k])).then(ok => { if (ok) toast('Saved', 'ok'); }); };
    return [h('form', { class: 'gaform', onsubmit: e => { e.preventDefault(); save(); } }, field('Title', title), field('Description', desc), field('Picture', img), h('div', { class: 'row' }, h('span', { class: 'grow' }), h('button', { class: 'btn pri' }, 'Save'))),
      h('div', { class: 'gaform' }, h('span', { class: 'lbl' }, 'Who can join'), h('div', { class: 'galist' }, PRIV.map(([k, l, d]) => h('button', { class: 'garow' + (k === now ? ' on' : ''), 'aria-pressed': String(k === now), onclick: async () => {
        if (k !== now && await confirmAct(`Make the group ${l.toLowerCase()}? ${d}.`)) change(() => groupPoke(f, { entry: { privacy: k } }), x => x.admissions.privacy === k);
      } }, h('span', { class: 'grow gat' }, h('b', null, l), h('small', null, d)), k === now ? icon('check') : null))))];
  }

  function draw() {
    if (!g() || !canRun(f)) return close(); // left it, or no longer ours to run
    const body = $('.gab', el), top = body ? body.scrollTop : 0, asks = Object.keys((g().admissions || {}).requests || {}).length;
    const tab = (k, l) => h('button', { class: 'tab' + (st.tab === k ? ' on' : ''), onclick: () => { st.tab = k; st.edit = null; draw(); } }, l);
    clear(el, h('div', { class: 'mhead' }, h('button', { class: 'wb', title: 'Back', onclick: close }, '‹'), h('div', { class: 'grow mtitle' }, g().meta.title || f)),
      h('div', { class: 'tabs' }, tab('channels', 'Channels'), tab('members', 'Members' + (asks ? ` (${asks})` : '')), tab('roles', 'Roles'), tab('group', 'Group')),
      h('div', { class: 'gab' }, h('div', { class: 'gaw' }, st.edit ? ('chan' in st.edit ? chanForm() : roleForm()) : { channels, members, roles, group: settings }[st.tab]())));
    if (!st.edit) $('.gab', el).scrollTop = top;
  }
  pane.append(el); draw();
  return { close, back: () => { if (st.edit) { st.edit = null; draw(); } else close(); }, editChan: n => editChan(n) };
}
