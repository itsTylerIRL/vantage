/* vantage app center: your apps as icons, and what other ships publish (%treaty).
   an app's page slides in beside them, with its switches */
'use strict';
const sw = (label, on, f, o = {}) => h('button', { class: 'acs' + (on ? ' on' : ''), role: 'switch', 'aria-checked': String(!!on), disabled: o.off, title: o.title || '', onclick: f }, h('span', { class: 'grow' }, label), h('i'));

/* an app somebody publishes: its picture, like appIcon for one that isn't here yet */
function storeIcon(t, cls = '') {
  const bg = String(t.color || '').replace(/^0x/, '').replace(/\./g, '').padStart(6, '0'), src = /^(https:\/\/|data:image\/)/.test(t.image || '') ? t.image : null;
  const el = h('span', { class: 'ai ' + cls, style: { backgroundColor: '#' + (/^[\da-f]{6}$/i.test(bg) ? bg : '26323e'), color: pale(bg) ? '#10181e' : null } }, (t.title || t.desk || '?')[0].toUpperCase());
  const put = u => { el.style.backgroundImage = `url("${u.replace(/["\\\n]/g, encodeURIComponent)}")`; el.textContent = ''; };
  if (src) { if (!ICON.ok.has(src)) { const p = loadIcon(src); ICON.ok.set(src, p); p.then(u => ICON.ok.set(src, u), () => { }); } const had = ICON.ok.get(src); typeof had === 'string' ? put(had) : had.then(put, () => { }); }
  return el;
}

VIEWS.center = (root, w) => {
  const o = w.opts || {}, p = S.L.prefs;
  const st = { tab: o.tab || 'installed', ship: o.ship || null, q: '', sel: null, gone: false, asked: {} }; // sel: { desk } here, or { ship, desk } published
  const inp = h('input', { class: 'inp', placeholder: 'Search', spellcheck: 'false', autocapitalize: 'off', 'aria-label': 'Search apps', oninput: () => { st.q = inp.value.trim().toLowerCase(); draw(); },
    onkeydown: e => { if (e.key === 'Enter') { const s = asShip(st.q); if (s) look(s); else { const b = $('.act, .acc', body); if (b) b.click(); } } else if (e.key === 'Escape' && inp.value) { e.stopPropagation(); clearQ(); } } });
  const clearQ = () => { inp.value = st.q = ''; draw(); };
  const tabs = h('div', { class: 'seg acseg' }), body = h('div', { class: 'scroll acb' }), side = h('div', { class: 'acd' });
  const pane = h('div', { class: 'pane ac' }, h('div', { class: 'tabs ach' }, tabs, h('span', { class: 'grow' }), h('label', { class: 'acq' }, icon('search'), inp)), h('div', { class: 'acm' }, body, side));
  root.append(pane);
  const asShip = q => { const s = q.replace(/^~?/, '~'); return q.startsWith('~') && /^~([a-z]{3}|[a-z]{6}(-[a-z]{6})*(--[a-z]{6}(-[a-z]{6})*)?)$/.test(s) ? s : null; };
  const title = d => (d.docket && d.docket.title) || d.desk;
  const pick = x => { st.sel = x; mark(); drawSide(true); };
  const keyOf = x => x ? (x.ship || '') + '/' + x.desk : '';
  const mark = () => $$('[data-a]', body).forEach(e => e.classList.toggle('sel', e.dataset.a === keyOf(st.sel)));
  const go = (tab, ship = null) => { Object.assign(st, { tab, ship, sel: null }); inp.value = st.q = ''; body.scrollTop = 0; draw(); drawSide(); };

  /* ---- yours ---- */
  const acts = d => {
    const prot = d.desk === 'base' || d.desk === 'vantage', open = launchable(d), a = appInfo(d.desk);
    return [{ head: title(d) },
      open ? { label: 'Open', on: () => openApp(d.desk) } : null,
      open ? { label: 'New window', icon: 'plus', on: () => openApp(d.desk, { fresh: true }) } : null,
      open ? { label: 'Open in new tab', icon: 'pop', on: () => window.open(a.href, '_blank', 'noopener') } : null,
      open ? { label: isPinned(d.desk) ? 'Unpin from taskbar' : 'Pin to taskbar', icon: 'pin', on: () => { togglePin(d.desk); drawSide(); } } : null,
      open ? '-' : null,
      { label: 'Details', icon: 'sliders', on: () => pick({ desk: d.desk }) },
      { label: 'Inspect', icon: 'info', on: () => inspect(d.desk) },
      isUpdated(d.desk) ? { label: 'What changed', icon: 'bolt', on: () => { markSeen(d.desk); whatChanged(d.desk); } } : null,
      '-',
      d.zest === 'live' ? { label: 'Suspend', icon: 'pause', disabled: prot, on: () => kiln('suspend', d.desk) } : d.zest === 'dead' ? { label: 'Turn on', icon: 'play', on: () => kiln('revive', d.desk) } : null,
      d.sync ? { label: 'Pause updates', icon: 'ota', on: () => kiln('pause', d.desk) } : d.paused ? { label: 'Resume updates', icon: 'ota', on: () => kiln('resume', d.desk) } : null,
      gone(d) ? null : { label: 'Uninstall', icon: 'trash', danger: true, disabled: prot, on: () => kiln('uninstall', d.desk) }];
  };
  const gone = d => offWhy(d) === 'off';
  const tile = d => {
    const off = d.zest !== 'live', k = '/' + d.desk, more = (x, y, el) => menu(x, y, acts(d), el);
    return h('div', { class: 'acw' + (off ? ' off' : '') + (keyOf(st.sel) === k ? ' sel' : ''), 'data-a': k, oncontextmenu: e => { e.preventDefault(); more(e.clientX, e.clientY); } },
      h('button', { class: 'act', title: '%' + d.desk, onclick: () => launchable(d) ? openApp(d.desk) : pick({ desk: d.desk }) }, h('span', { class: 'aci' }, appIcon(d.desk, 'xl'),
        d.blocked ? h('span', { class: 'acp warn', title: 'Holding back a kernel update' }, icon('ota')) : d.paused && !off ? h('span', { class: 'acp', title: 'Updates paused' }, icon('pause')) : isUpdated(d.desk) ? h('span', { class: 'acp dotp', title: 'Updated' }) : null),
        h('span', { class: 'n' }, title(d))),
      h('button', { class: 'acx', title: 'Options', 'aria-label': 'Options for ' + title(d), onclick: e => { const r = e.currentTarget.getBoundingClientRect(); more(r.left, r.bottom + 2, e.currentTarget); } }, icon('dots')));
  };
  const group = (name, ds, extra) => ds.length ? [name ? h('div', { class: 'lbl acl' }, name, extra) : null, h('div', { class: 'acg' }, ds.map(tile))] : null;
  const yours = () => {
    const live = S.desks.filter(d => d.zest === 'live'), off = S.desks.filter(gone), open = st.gone || off.some(d => keyOf(st.sel) === '/' + d.desk);
    return [group('', live.filter(launchable)), group('Suspended', S.desks.filter(d => offWhy(d) === 'suspended')), group('Need an update', S.desks.filter(d => d.zest === 'held')), group('In the background', live.filter(d => !launchable(d))),
      off.length ? h('button', { class: 'lbl acl acgone', 'aria-expanded': String(open), onclick: () => { st.gone = !open; if (open && gone(S.byDesk[(st.sel || {}).desk] || {})) pick(null); draw(); } }, icon(open ? 'chevd' : 'chev'), 'Off', h('span', { class: 'faint' }, off.length)) : null,
      open ? group('', off) : null];
  };

  /* ---- from other ships ---- */
  const appsOf = s => Object.values(S.treaties[s] || {}).sort((a, b) => a.title.localeCompare(b.title));
  const mine = (s, t) => { const d = S.byDesk[t.desk]; return d && (d.sync || d.paused || {}).ship === s ? d : null; };
  const get = (s, t) => {
    const have = S.byDesk[t.desk], d = mine(s, t) || (s === our() ? have : null), b = (l, c, f, x) => h('button', { class: 'btn acget ' + c, onclick: e => { e.stopPropagation(); f(); }, ...x }, l);
    if (GETTING.has(s + '/' + t.desk)) return h('span', { class: 'acget dim' }, h('span', { class: 'spin' }), 'Getting');
    if (d && launchable(d)) return b('Open', '', () => openApp(t.desk));
    if (d && d.zest === 'live') return h('span', { class: 'acget dim' }, 'Installed');
    if (have && have.zest === 'live') return h('span', { class: 'acget warn', title: `%${t.desk} is already installed from ${srcText(have)}` }, 'Name taken');
    return b('Get', 'pri', () => install(s, t.desk));
  };
  const card = (s, t) => h('div', { class: 'acc' + (keyOf(st.sel) === s + '/' + t.desk ? ' sel' : ''), 'data-a': s + '/' + t.desk, role: 'button', tabindex: 0, onclick: () => pick({ ship: s, desk: t.desk }), onkeydown: e => { if (e.key === 'Enter' && e.target === e.currentTarget) pick({ ship: s, desk: t.desk }); } },
    storeIcon(t, 'lg'), h('div', { class: 'grow' }, h('b', { class: 'ell' }, t.title), h('div', { class: 'info' }, t.info)), get(s, t));
  const face = (s, on, f, sub) => h('button', { class: 'acf' + (on ? ' on' : ''), title: s, onclick: f }, avatar(s), h('span', { class: 'ell' }, nick(s)), sub);
  const ships = () => [...new Set([...Object.keys(S.allies), ...Object.keys(S.treaties)])].filter(s => s !== our() || appsOf(s).length).sort((a, b) => appsOf(b).length - appsOf(a).length || a.localeCompare(b));
  /* who else might: whoever your apps come from, then your pals */
  const ideas = known => [...new Set([...S.desks.map(d => (d.sync || {}).ship), ...PALS.list.filter(x => x.mutual).map(x => x.ship)])].filter(s => s && s !== our() && !known.includes(s)).slice(0, 8);
  const look = async s => {
    st.tab = 'get'; st.ship = s; st.sel = null; inp.value = st.q = ''; st.asked[s] = 'busy'; draw(); drawSide();
    if (!S.allies[s] && s !== our()) try { await post('/ally/' + s); setTimeout(loadAllies, 600); } catch { toast('Could not reach ' + s, 'bad'); }
    await pollTreaties(s); st.asked[s] = 'done'; draw();
  };
  const discover = () => {
    const all = ships(), some = st.ship ? [st.ship] : all.filter(s => appsOf(s).length), more = st.ship ? [] : ideas(all);
    const bar = h('div', { class: 'acfs' }, h('button', { class: 'acf' + (st.ship ? '' : ' on'), onclick: () => go('get') }, h('span', { class: 'mav' }, icon('grid')), h('span', null, 'All')),
      (st.ship && !all.includes(st.ship) ? [st.ship, ...all] : all).map(s => face(s, st.ship === s, () => { go('get', s); if (!appsOf(s).length) look(s); })),
      h('button', { class: 'acf', title: 'Add a publisher', onclick: () => { inp.value = '~'; inp.focus(); inp.setSelectionRange(1, 1); st.q = '~'; } }, h('span', { class: 'mav' }, icon('plus')), h('span', null, 'Add')));
    return [bar, some.map(s => {
      const as = appsOf(s);
      return h('section', { class: 'acs1' }, h('div', { class: 'acsh' }, avatar(s, 'sm'), h('b', { class: 'ell' }, nick(s)), nick(s) === shortShip(s) ? null : h('span', { class: 'mono faint ell' }, shortShip(s))),
        as.length ? h('div', { class: 'accs' }, as.map(t => card(s, t))) : h('div', { class: 'empty' }, st.asked[s] === 'busy' ? [h('span', { class: 'spin' }), ' Asking ' + nick(s)] : nick(s) + ' has no apps to share, or is offline'));
    }), more.length ? h('section', { class: 'acs1' }, h('div', { class: 'lbl acl' }, 'You may know'), h('div', { class: 'acfs' }, more.map(s => face(s, false, () => look(s))))) : null,
      !some.length && !more.length ? h('div', { class: 'empty' }, 'Add a ship to see its apps') : null];
  };
  const found = () => {
    const s = asShip(st.q), hit = (...xs) => xs.some(x => (x || '').toLowerCase().includes(st.q)), ds = S.desks.filter(d => hit(d.desk, title(d))).sort((a, b) => launchable(b) - launchable(a));
    const ts = ships().flatMap(x => appsOf(x).filter(t => !mine(x, t) && hit(t.desk, t.title, t.info, x, nick(x))).map(t => [x, t]));
    return [s ? h('div', { class: 'acfs' }, face(s, false, () => look(s), h('span', { class: 'faint' }, 'See their apps'))) : null, group('Yours', ds),
      ts.length ? [h('div', { class: 'lbl acl' }, 'Get'), h('div', { class: 'accs' }, ts.map(([x, t]) => card(x, t)))] : null,
      !s && !ds.length && !ts.length ? h('div', { class: 'empty' }, st.q.startsWith('~') ? 'Type a ship’s whole name' : 'Nothing called that') : null];
  };

  /* ---- one app ---- */
  const list = (key, d) => () => { toggleList(key, d.desk); renderTasks(); renderTray(); if (LAUNCH) LAUNCH.draw(); drawSide(); };
  const drawSide = fresh => {
    const x = st.sel, t = x && x.ship ? (S.treaties[x.ship] || {})[x.desk] : null, d = x && (x.ship ? t && mine(x.ship, t) : S.byDesk[x.desk]);
    pane.classList.toggle('det', !!(d || t)); if (!d && !t) return clear(side);
    const k = (d && d.docket) || t || {}, from = x.ship || ((d.sync || d.paused || {}).ship), prot = d && (d.desk === 'base' || d.desk === 'vantage'), open = d && launchable(d), a = open && appInfo(d.desk), at = side.scrollTop;
    const web = /^https?:\/\//.test(k.website || '') ? k.website : null;
    clear(side, h('button', { class: 'wb acdx', title: 'Close', onclick: () => pick(null) }, icon('x')),
      h('div', { class: 'acdh' }, d ? appIcon(d.desk, 'xxl') : storeIcon(t, 'xxl'), h('h2', null, k.title || x.desk),
        h('div', { class: 'mono faint' }, '%' + x.desk, k.version ? ' · ' + k.version : ''),
        from ? h('button', { class: 'acby', onclick: () => { go('get', from); if (!appsOf(from).length) look(from); } }, avatar(from, 'xs'), nick(from)) : gone(d) || d.desk === 'base' ? null : h('span', { class: 'faint' }, 'Local'),
        h('div', { class: 'acts' }, d ? open ? [h('button', { class: 'btn pri', onclick: () => openApp(d.desk) }, 'Open'), h('button', { class: 'btn ib', title: 'Open in new tab', onclick: () => window.open(a.href, '_blank', 'noopener') }, icon('pop'))]
          : d.zest === 'dead' ? h('button', { class: 'btn pri', onclick: () => kiln('revive', d.desk) }, 'Turn on') : null : get(x.ship, t))),
      k.info ? h('p', { class: 'acin' }, k.info) : null,
      d && d.blocked ? h('p', { class: 'acin warn' }, 'A newer kernel is waiting for this app to support it. Suspend it to let the update in.') : null,
      d && d.zest === 'held' ? h('p', { class: 'acin warn' }, 'Too old for this kernel. It starts again once its publisher updates it.') : null,
      d ? h('div', { class: 'acss' },
        sw('Running', d.zest === 'live', () => kiln(d.zest === 'live' ? 'suspend' : 'revive', d.desk), { off: prot || d.zest === 'held', title: prot ? 'Vantage needs this' : '' }),
        d.sync || d.paused ? sw('Automatic updates', !!d.sync, () => kiln(d.sync ? 'pause' : 'resume', d.desk)) : null,
        open ? [sw('On the taskbar', isPinned(d.desk), () => { togglePin(d.desk); drawSide(); }), sw('In the launcher', !p.hidden.includes(d.desk), list('hidden', d)), sw('Open at login', p.autostart.includes(d.desk), list('autostart', d))] : null,
        d.zest === 'live' && d.docket ? sw('Notifications', !isMuted(d.desk), list('muted', d)) : null) : null,
      h('div', { class: 'acfx' }, d && d.agents.length ? kvf('Agents', d.agents.filter(q => q.live).length + ' of ' + d.agents.length + ' running') : null, k.license ? kvf('License', k.license) : null,
        web ? kvf('Website', h('a', { href: web, target: '_blank', rel: 'noopener', class: 'ell' }, web.replace(/^https?:\/\/(www\.)?|\/$/g, ''))) : null),
      d ? h('div', { class: 'acft' }, h('button', { class: 'btn', onclick: () => inspect(d.desk) }, icon('info'), 'Inspect'), h('span', { class: 'grow' }), gone(d) ? null : h('button', { class: 'btn danger', disabled: prot, onclick: () => kiln('uninstall', d.desk) }, 'Uninstall')) : null);
    side.scrollTop = fresh ? 0 : at;
    if (fresh) { side.classList.remove('in'); void side.offsetWidth; side.classList.add('in'); }
  };

  const draw = () => {
    const at = body.scrollTop, fx = ($('.acfs', body) || {}).scrollLeft;
    clear(tabs, [['installed', 'Yours'], ['get', 'Discover']].map(([k, l]) => h('button', { class: st.tab === k && !st.q ? 'on' : '', onclick: () => go(k) }, l)));
    clear(body, st.q ? found() : st.tab === 'installed' ? yours() : discover());
    body.scrollTop = at; const f = $('.acfs', body); if (f && fx) f.scrollLeft = fx;
  };
  const again = () => { draw(); drawSide(); };
  const offs = [on('desks', again), on('treaty', again), on('msg', debounce(() => { if (st.tab === 'get' || st.sel) again(); }, 200))];
  draw(); loadAllies();
  if (st.ship) look(st.ship);
  w.layers = () => [...(st.q ? [clearQ] : st.ship ? [() => go('get')] : []), ...(st.sel ? [() => pick(null)] : [])];
  w.onOpts = o => { if (o.ship) look(o.ship); else if (o.tab) go(o.tab); };
  return () => offs.forEach(f => f());
};
