/* vantage settings: a few short pages, and a search over all of them */
'use strict';
const SPAGES = [['look', 'Appearance', 'image'], ['desktop', 'Desktop', 'grid'], ['time', 'Clock & weather', 'sun'], ['saver', 'Screensaver', 'moon'], ['notifs', 'Notifications', 'bell'], ['visitors', 'Visitors', 'hand'], ['privacy', 'Privacy', 'eyeoff'], ['system', 'System', 'gear']];
const SGROUPS = { clocks: 'time', weather: 'time', launcher: 'desktop', home: 'visitors', screens: 'system', loading: 'look' }; // a part of a page, opened from elsewhere
const WALLNAMES = { isoline: 'Contours', image: 'Picture', shuffle: 'Shuffle', none: 'Plain' };

/* ---- themes: a name for a whole look. they leave a picture or shuffle wallpaper alone ---- */
const SCENE_NAMES = { globe: 'Globe', ridges: 'Signal', radar: 'Radar', well: 'Tunnel', dots: 'Minimal' };
const mkTheme = (name, accent, accent2, o = {}) => ({ name, light: false, accent, accent2, corners: 'soft', solid: 82, blur: true, brackets: true, mark: true, loaders: ['globe', 'ridges', 'radar', 'well'], bootScene: 'globe', wall: 'isoline', ...o });
const THEMES = [
  mkTheme('Vantage', '#8be9fd', '#bd93f9'),
  mkTheme('Daylight', '#8be9fd', '#bd93f9', { light: true }),
  mkTheme('Phosphor', '#50fa7b', '#f1fa8c', { corners: 'square', solid: 94, blur: false, loaders: ['radar'], bootScene: 'radar', wall: 'none' }),
  mkTheme('Dusk', '#ff79c6', '#ffb86c', { corners: 'round', solid: 62, loaders: ['well', 'ridges'], bootScene: 'well', brackets: false }),
  mkTheme('Ember', '#ffb86c', '#ff5555', { loaders: ['ridges'], bootScene: 'ridges' }),
  mkTheme('Mono', '#eaeaea', '#7f8c93', { corners: 'square', solid: 90, brackets: false, mark: false, loaders: ['dots'] }),
  mkTheme('Paper', '#3f7fbf', '#c0663f', { light: true, corners: 'round', solid: 97, blur: false, brackets: false, mark: false, wall: 'none', loaders: ['dots'], bootScene: 'ridges' }),
];
/* a theme from a file or an older version: only known values get through */
function cleanTheme(o) {
  if (!o || typeof o !== 'object' || !/^#[\da-f]{6}$/i.test(o.accent)) return null;
  const d = THEMES[0], bool = k => typeof o[k] === 'boolean' ? o[k] : d[k], pick = (Array.isArray(o.loaders) ? o.loaders : []).filter((x, i, a) => Object.hasOwn(SCENE_NAMES, x) && a.indexOf(x) === i);
  return { name: String(o.name || 'Theme').trim().slice(0, 40) || 'Theme', light: bool('light'), accent: o.accent.toLowerCase(), accent2: /^#[\da-f]{6}$/i.test(o.accent2) ? o.accent2.toLowerCase() : d.accent2, corners: Object.hasOwn(CORNERS, o.corners) ? o.corners : d.corners,
    solid: clamp(Math.round(+o.solid) || d.solid, 30, 100), blur: bool('blur'), brackets: bool('brackets'), mark: bool('mark'), loaders: pick.length ? pick : d.loaders, bootScene: o.bootScene === 'shuffle' || Object.hasOwn(SCENE_NAMES, o.bootScene) ? o.bootScene : d.bootScene, wall: o.wall === 'none' ? 'none' : 'isoline' };
}
const plainWall = () => !['image', 'shuffle'].includes(S.L.prefs.wall);
const lookNow = name => cleanTheme({ ...S.L.prefs, name });
const sameLook = (a, b) => Object.keys(a).every(k => k === 'name' || k === 'wall' && !plainWall() || (k === 'loaders' ? [...a[k]].sort().join() === [...b[k]].sort().join() : a[k] === b[k]));
function wearTheme(t) { const p = S.L.prefs, { name, wall, accent, loaders, ...rest } = t; Object.assign(p, rest, { loaders: [...loaders] }); setAccent(accent); if (plainWall()) p.wall = wall; }

VIEWS.settings = (root, w) => {
  const L = () => S.L, p = () => S.L.prefs;
  const find = h('input', { class: 'inp', type: 'search', placeholder: 'Search settings', 'aria-label': 'Search settings', oninput: () => draw(), onkeydown: e => { if (e.key === 'Escape' && find.value) { e.stopPropagation(); find.value = ''; draw(); } } });
  const list = h('nav', { class: 'snl' }), body = h('div', { class: 'scroll sbody' }), pane = h('div', { class: 'pane sset' }, h('div', { class: 'snav' }, find, list), body);
  root.append(pane);
  let page = null, slim = false, RT = null, gone = false;
  const commit = () => { applyPrefs(); renderWidgets(); renderTasks(); saveLayout(); draw(); };
  const go = (k, at) => { page = k; w.opts = k ? { sec: k } : {}; find.value = ''; draw(); body.scrollTop = 0; const el = at && $('#set-' + at, body); if (el) body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top - 8; };

  /* ---- pieces ---- */
  const group = (title, rows, id) => h('section', { class: 'sgr', id: id ? 'set-' + id : null, 'data-k': title || '' }, title ? h('div', { class: 'lbl' }, title) : null, h('div', { class: 'acss' }, rows));
  const row = (label, ctl, words = '') => h('div', { class: 'srow', 'data-k': (typeof label === 'string' ? label : '') + ' ' + words }, h('span', { class: 'sl' }, label), h('span', { class: 'sc' }, ctl));
  const flip = (label, on, fn, words = '', o) => { const b = sw(label, on, fn, o); b.dataset.k = label + ' ' + words; return b; };
  const pref = (key, label, words) => flip(label, !!p()[key], () => { p()[key] = !p()[key]; commit(); }, words);
  const seg = (opts, now, set) => h('div', { class: 'seg' }, opts.map(([v, l]) => h('button', { class: v === now ? 'on' : '', 'aria-pressed': String(v === now), onclick: () => set(v) }, l)));
  const btn = (ic, label, fn, cls = '') => h('button', { class: 'btn ' + cls, onclick: fn }, ic ? icon(ic) : null, label);
  const note = (text, words = '') => h('div', { class: 'srow faint snote', 'data-k': words }, text);
  const chips = (keys, off, tip) => keys.map(k => h('button', { class: 'btn', title: tip, onclick: () => off(k) }, appIcon(k, 'sm'), (appInfo(k) || {}).title || k, icon('x')));
  const addApp = (had, on) => h('select', { class: 'inp', 'aria-label': 'Add an app', onchange: e => { if (e.target.value) on(e.target.value); } }, h('option', { value: '' }, '+ add'),
    [...Object.keys(SYS).map(k => appInfo('sys:' + k)), ...S.desks.filter(launchable).map(d => appInfo(d.desk))].filter(a => a && !had.includes(a.key)).map(a => h('option', { value: a.key }, a.title)));
  const mover = (arr, i, after = () => { }) => [h('button', { class: 'btn ib', title: 'Move up', disabled: !i, onclick: () => { arr.splice(i - 1, 0, arr.splice(i, 1)[0]); commit(); after(); } }, '↑'), h('button', { class: 'btn ib', title: 'Remove', onclick: () => { arr.splice(i, 1); commit(); after(); } }, icon('x'))];
  const shufInfo = h('span', { class: 'mono dim ell', style: { minWidth: 0 } }), drawInfo = () => { shufInfo.textContent = SHUF.info(); };
  drawInfo();

  /* ---- what visitors get: kept by the agent, not the layout ---- */
  const loadRoot = async () => { try { const [r, f] = await Promise.all([api('/root'), api('/front')]); RT = { ...r, made: !!f }; } catch { RT = false; } if (!gone && !typing()) draw(); };
  const setRoot = async (on, guest) => {
    try { await post('/root', { on, guest }); } catch { toast('Not saved: it must be a path on this ship, like /guestbook', 'bad'); }
    setTimeout(loadRoot, 1200);
  };
  let other = false;
  const home = () => {
    if (!RT) return [note(RT === null ? 'Loading' : 'Could not read')];
    const opts = [['', 'Login page'], ['/apps/vantage/front', 'Visitor page'], ...(RT.hawk ? [['/-', 'Hawk page']] : [])], custom = other || !!RT.guest && !opts.some(o => o[0] === RT.guest);
    const pick = v => { other = v === '*'; if (other) { draw(); const i = $('.spath', body); if (i) i.focus(); } else if (v === '/apps/vantage/front') { VIS_ON = true; openSys('visitors'); setTimeout(loadRoot, 6000); } else setRoot(RT.on, v); };
    return [
      flip('Open Vantage at my ship’s address', RT.on, () => setRoot(!RT.on, RT.guest || (RT.hawk && !RT.on ? '/-' : '')), 'home page root serve url /', { title: RT.on ? `Turning this off gives / back to %${RT.prev || 'docket'}` : `Now served by %${RT.owner || 'nothing'}` }),
      RT.on && !RT.held ? note(`%${RT.owner || 'nothing'} has it now. Vantage takes it back within 5 minutes.`) : null,
      row('Everyone else sees', h('select', { class: 'inp', onchange: e => pick(e.target.value) }, opts.map(([v, l]) => h('option', { value: v, selected: !custom && RT.guest === v }, l)), h('option', { value: '*', selected: custom }, 'Another page…')), 'visitors guest public login hawk'),
      custom ? row('Page', h('input', { class: 'inp spath', placeholder: '/guestbook', value: opts.some(o => o[0] === RT.guest) ? '' : RT.guest, onchange: e => { other = false; setRoot(RT.on, e.target.value.trim()); } })) : null,
      row('Visitor page', [btn('edit', 'Edit', () => openSys('visitors')), RT.made ? h('a', { class: 'btn', href: '/apps/vantage/front', target: '_blank' }, icon('pop'), 'View') : null], 'profile sigil public apps links social view edit')];
  };

  /* ---- weather ---- */
  const wxRes = h('div', { class: 'swx' });
  const city = async q => {
    if (!q.trim()) return;
    clear(wxRes, h('div', { class: 'dim' }, 'Searching…'));
    try {
      const r = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&name=' + encodeURIComponent(q.trim()))).json();
      clear(wxRes, (r.results || []).map(c => h('button', { class: 'si', onclick: () => { L().weather = { name: c.name, lat: c.latitude, lon: c.longitude }; S.weather = null; clear(wxRes); saveLayout(); loadWeather(true); draw(); } }, [c.name, c.admin1, c.country_code].filter(Boolean).join(', '))));
      if (!(r.results || []).length) clear(wxRes, h('div', { class: 'dim' }, 'No matches'));
    } catch { clear(wxRes, h('div', { class: 'bad' }, 'Lookup failed')); }
  };

  /* ---- themes and loaders ---- */
  const mini = t => {
    const bg = t.light ? '#e9eef1' : '#000', c = `rgb(${t.light ? LOADER.ink(hexRgb(t.accent)) : hexRgb(t.accent)})`, c2 = `rgb(${t.light ? LOADER.ink(hexRgb(t.accent2)) : hexRgb(t.accent2)})`, rad = CORNERS[t.corners] * 6 + 'px';
    return h('span', { class: 'thp', style: { background: t.wall === 'none' ? bg : `radial-gradient(circle at 85% 90%, color-mix(in srgb, ${c2} 45%, ${bg}), transparent 60%), radial-gradient(circle at 10% 0%, color-mix(in srgb, ${c} 32%, ${bg}), transparent 55%), ${bg}` } },
      h('i', { class: 'b', style: { background: `color-mix(in srgb, ${c} 16%, ${bg})` } }), h('i', { class: 'w', style: { borderColor: c, borderRadius: rad, background: `color-mix(in srgb, ${bg} ${t.solid}%, transparent)` } }, h('i', { class: 'l', style: { top: '8px', background: c } }), h('i', { class: 'l', style: { top: '16px', right: '14%', background: `color-mix(in srgb, ${c} 35%, ${bg})` } })), h('i', { class: 'd', style: { background: c2 } }));
  };
  const wear = t => {
    const was = lookNow('was'), wall = p().wall, tint = p().wallTint, known = [...THEMES, ...(L().themes || [])].some(x => sameLook(x, was));
    wearTheme(t); commit();
    if (!known) richToast('sys:settings', t.name, () => { wearTheme(was); p().wall = wall; p().wallTint = tint; commit(); }, 'Undo');
  };
  const themeTile = (t, own) => { const on = sameLook(t, lookNow('')); return h('div', { class: 'th' + (on ? ' on' : '') }, h('button', { 'aria-pressed': String(on), title: t.name, onclick: () => wear(t) }, mini(t), h('span', { class: 'nm' }, t.name)),
    own ? h('button', { class: 'x', title: 'Delete ' + t.name, onclick: () => { const all = L().themes, i = all.indexOf(t); all.splice(i, 1); commit(); richToast('sys:settings', t.name + ' deleted', () => { L().themes.splice(i, 0, t); commit(); }, 'Undo'); } }, icon('x')) : null); };
  const keep = t => { const all = L().themes = L().themes || [], i = all.findIndex(x => x.name.toLowerCase() === t.name.toLowerCase()); i < 0 ? all.push(t) : all[i] = t; };
  const saveAs = name => { if (!name.trim()) return toast('Give it a name'); keep(lookNow(name)); commit(); };
  const exportLook = () => { const t = [...(L().themes || []), ...THEMES].find(x => sameLook(x, lookNow(''))) || lookNow('My theme'), a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ vantageTheme: 1, ...t }, null, 2)], { type: 'application/json' })), download: (t.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'theme') + '.vantage-theme.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  const importText = text => { let t = null; try { const j = JSON.parse(text); t = j && j.vantageTheme === 1 ? cleanTheme(j) : null; } catch { } if (!t) return toast('Not a Vantage theme', 'bad'); if (THEMES.some(x => x.name.toLowerCase() === t.name.toLowerCase())) t.name += ' 2'; keep(t); wear(t); };
  const importLook = () => h('input', { type: 'file', accept: '.json,application/json', onchange: async e => { const f = e.target.files[0]; if (f) f.size > 20000 ? toast('Not a Vantage theme', 'bad') : importText(await f.text()); } }).click();
  w.importTheme = importText;
  const shown = {}; // running previews, kept while the page redraws around them
  const preview = k => { if (!shown[k] || !shown[k].isConnected) { shown[k] = h('span', { class: 'ldp' }); LOADER.run(shown[k], { scene: k }); } return shown[k]; };
  const loaderTiles = () => { const q = p(), had = Object.keys(SCENE_NAMES).filter(k => q.loaders.includes(k)); return h('div', { class: 'srow thg', 'data-k': 'loading animation loader shuffle ' + Object.values(SCENE_NAMES).join(' ') }, Object.entries(SCENE_NAMES).map(([k, name]) => { const on = had.includes(k); return h('div', { class: 'th' + (on ? ' on' : '') }, h('button', { 'aria-pressed': String(on), onclick: () => { q.loaders = on ? had.filter(x => x !== k) : [...had, k]; if (!q.loaders.length) q.loaders = [k]; commit(); } }, preview(k), h('span', { class: 'nm' }, name))); })); };

  /* ---- the pages ---- */
  const PG = {
    look() {
      const q = p(), dim = () => row(q.light ? 'Lighten' : 'Darken', h('input', { type: 'range', min: 0, max: 90, 'aria-label': 'Dim the wallpaper', value: q.wallDim === undefined ? 45 : q.wallDim, oninput: e => { q.wallDim = +e.target.value; paintWall(); }, onchange: () => saveLayout() }), 'wallpaper dim brightness');
      const nm = h('input', { class: 'inp', placeholder: 'Name', maxlength: 40, 'aria-label': 'Theme name', onkeydown: e => { if (e.key === 'Enter') saveAs(nm.value); } });
      return [
        group('Themes', [
          h('div', { class: 'srow thg', 'data-k': 'theme ' + [...THEMES, ...(L().themes || [])].map(t => t.name).join(' ') }, THEMES.map(t => themeTile(t)), (L().themes || []).map(t => themeTile(t, true))),
          row('Save this look', [nm, btn(null, 'Save', () => saveAs(nm.value))], 'theme own custom'),
          row('Share', [btn('up', 'Import', importLook), btn('pop', 'Export', exportLook)], 'theme file import export')]),
        group('Customize', [
          row('Mode', seg([[false, 'Dark'], [true, 'Light']], !!q.light, v => { q.light = v; commit(); }), 'dark light theme'),
          row('Accent', [ACCENTS.map(c => h('button', { class: 'sw' + (SHUF.accent() === c ? ' on' : ''), title: c, style: { background: c }, onclick: () => { setAccent(c); commit(); } })),
            h('input', { type: 'color', class: 'accin', title: 'Any colour', value: SHUF.accent(), oninput: e => { setAccent(e.target.value); applyPrefs(); }, onchange: e => { setAccent(e.target.value); commit(); } })], 'colour color theme'),
          row('Second colour', h('input', { type: 'color', class: 'accin', title: 'Any colour', value: q.accent2, oninput: e => { q.accent2 = e.target.value; applyPrefs(); }, onchange: e => { q.accent2 = e.target.value; commit(); } }), 'color accent gradient'),
          row('Corners', seg([['square', 'Square'], ['soft', 'Soft'], ['round', 'Round']], q.corners, v => { q.corners = v; commit(); }), 'round radius'),
          row('Window opacity', h('input', { type: 'range', min: 30, max: 100, 'aria-label': 'Window opacity', value: q.solid, oninput: e => { q.solid = +e.target.value; applyLook(q.light); }, onchange: () => commit() }), 'glass transparent solid see-through'),
          pref('blur', 'Blur behind windows', 'glass frosted transparent'), pref('brackets', 'Corner brackets', 'desktop details'), pref('mark', 'Ship name on the desktop', 'details vantage mark'),
          pref('motion', 'Animations', 'motion loading reduce')]),
        group('Wallpaper', [
          row('Show', seg(WALLS.map(x => [x, WALLNAMES[x]]), q.wall, setWall), 'wallpaper background isoline picture folder'),
          q.wall === 'image' ? [row('Picture', [btn('up', 'Choose', pickWall), btn('cloud', 'Storage', () => openSys('storage'))], 'wallpaper image'), dim()] : null,
          q.wall === 'shuffle' ? [
            row('Folder', [shufInfo, btn('folder', inMobile() ? 'This device' : 'This computer', SHUF.pick), btn('cloud', 'Storage', () => openSys('storage'))], 'wallpaper shuffle'),
            row('Change every', [seg([[5, '5 min'], [30, '30 min'], [60, 'Hour'], [1440, 'Day']], SHUF.every(), v => { q.wallEvery = v; commit(); }), btn('next', 'Next', () => SHUF.next())], 'wallpaper shuffle'),
            flip('Match colours to each picture', q.wallTint !== false, () => { q.wallTint = q.wallTint === false; commit(); }, 'wallpaper shuffle accent'), dim()] : null,
          q.wall === 'isoline' ? pref('wallMove', 'Animate', 'wallpaper motion') : null]),
        group('Loading animation', [loaderTiles(),
          row('When Vantage starts', h('select', { class: 'inp', 'aria-label': 'When Vantage starts', onchange: e => { q.bootScene = e.target.value; commit(); } }, [...Object.entries(SCENE_NAMES), ['shuffle', 'Shuffle']].map(([v, l]) => h('option', { value: v, selected: v === q.bootScene }, l))), 'boot startup loading animation')], 'loading')];
    },
    desktop() {
      const q = p(), l = L(), add = Object.values(widgetChoices()).flat();
      return [
        group('Widgets', [
          pref('widgets', 'Show widgets', 'desktop'),
          h('div', { class: 'srow swg', 'data-k': 'add widgets ' + add.map(c => c.label).join(' ') }, add.map(c => h('button', { class: 'btn' + (c.has ? ' on' : ''), title: c.desk ? 'From %' + c.desk : c.has ? 'On your desktop' : 'Add', onclick: c.on }, icon(c.has ? 'check' : 'plus'), c.label))),
          row('Layout', [inMobile() ? btn('edit', 'Edit home', () => editHome(true)) : null, btn('undo', 'Reset', () => { l.widgets = defWidgets(); for (const d of Object.values(l.devices || {})) d.wpos = {}; commit(); })], 'widgets reset home')]),
        group('Taskbar', [
          l.pinned.map((k, i) => { const a = appInfo(k), r = row(h('span', { class: 'row' }, appIcon(k, 'sm'), a ? a.title : k + ' (missing)'), mover(l.pinned, i)); r.dataset.k = 'taskbar pinned ' + (a ? a.title : k); return r; }),
          row('Pin an app', addApp(l.pinned, k => { l.pinned.push(k); commit(); }), 'taskbar add')]),
        group('Apps', [
          row('Open when Vantage starts', [chips(q.autostart, k => { q.autostart = q.autostart.filter(x => x !== k); commit(); }, 'Remove'), addApp(q.autostart, k => { q.autostart = [...q.autostart, k]; commit(); })], 'autostart login launch'),
          row('Hidden from launcher', q.hidden.length ? chips(q.hidden, k => { q.hidden = q.hidden.filter(x => x !== k); commit(); }, 'Show again') : h('span', { class: 'dim' }, 'None'), 'launcher hide show')], 'launcher')];
    },
    time() {
      const l = L(), q = p(), zones = Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : ['UTC'], here = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const tz = h('select', { class: 'inp', 'aria-label': 'Time zone' }, zones.map(z => h('option', { value: z, selected: z === here }, z))), name = h('input', { class: 'inp', placeholder: 'Label', 'aria-label': 'Label' }), wx = h('input', { class: 'inp', placeholder: 'City', 'aria-label': 'City', onkeydown: e => { if (e.key === 'Enter') city(wx.value); } });
      return [
        group('Clock', [pref('h24', '24-hour', 'time'), pref('seconds', 'Seconds', 'time')]),
        group('World clocks', [
          l.clocks.map((c, i) => { const r = row(c.label, [h('span', { class: 'mono dim ell' }, c.tz + '  ' + tzOffset(c.tz)), mover(l.clocks, i, renderTray)], 'time zone clock'); return r; }),
          row('Add', [tz, name, h('button', { class: 'btn ib', title: 'Add', onclick: () => { const z = tz.value; l.clocks.push({ tz: z, label: name.value.trim() || z.split('/').pop().replace(/_/g, ' ') }); commit(); renderTray(); } }, icon('plus'))], 'time zone clock')], 'clocks'),
        group('Weather', [
          l.weather ? row('Location', [h('span', { class: 'ell' }, l.weather.name), btn(null, 'Forget', () => { l.weather = null; S.weather = null; saveLayout(); emit('weather'); draw(); })], 'weather city') : null,
          q.net ? h('div', { class: 'srow swg', 'data-k': 'weather city location change' }, h('span', { class: 'sl' }, l.weather ? 'Change' : 'Location'), h('span', { class: 'sc' }, wx, btn('search', 'Find', () => city(wx.value))), wxRes)
            : row('Location', btn(null, 'Allow internet data', () => { q.net = true; commit(); }), 'weather city'),
          row('Units', seg([['f', '°F · mph'], ['c', '°C · km/h']], q.units, v => { q.units = v; S.weather = null; loadWeather(true); commit(); }), 'weather celsius fahrenheit temperature')], 'weather')];
    },
    saver() {
      const q = p(), app = SAVER.app(), all = SAVER.all();
      return [group(null, [
        row('Start after', seg([[0, 'Never'], [2, '2 min'], [5, '5'], [10, '10'], [20, '20'], [60, '1 hour']], SAVER.mins(), v => { q.saver = v; commit(); if (v && !SAVER.app()) askSaver(); }), 'screensaver idle away'),
        all.length > 1 ? row('Shown by', h('select', { class: 'inp', onchange: e => { q.saverApp = e.target.value; commit(); } }, all.map(d => h('option', { value: d, selected: d === app }, (appInfo(d) || {}).title || d))), 'screensaver app') : null,
        app ? row('Preview', btn('play', 'Try it', () => SAVER.start()), 'screensaver test') : row('Needs Drift', btn('plus', 'Install Drift', () => askSaver()), 'screensaver')])];
    },
    notifs() {
      const q = p();
      return [
        group(null, [pref('dnd', 'Do not disturb', 'notifications banners mute quiet'),
          row('Muted apps', q.muted.length ? q.muted.map(d => h('button', { class: 'btn', title: 'Unmute', onclick: () => { q.muted = q.muted.filter(x => x !== d); commit(); renderTray(); } }, (appInfo(d) || {}).title || d || 'System', icon('x'))) : h('span', { class: 'dim', title: 'Mute an app from the bell' }, 'None'), 'notifications unmute')]),
        group('When you’re not looking', [
          h('div', { class: 'srow', 'data-k': 'notifications alerts push background closed phone' }, h('div', { class: 'away' }, awayToggles(() => draw()), PUSH.id ? btn(null, 'Test', () => PUSH.test().then(() => toast('Sent. It shows once Vantage isn’t in front', 'ok'), e => toast('Failed: ' + e.message, 'bad'))) : null)),
          PUSH.able ? note('When closed: your ship sends an empty ping through your browser’s maker, then this device reads the message from your ship. They can see when, not what.', 'push privacy') : null])];
    },
    visitors: () => [group(null, home(), 'home')],
    privacy: () => [group(null, [pref('net', 'Internet data for widgets', 'privacy outside fetch weather markets'), note(p().net ? 'Weather comes from open-meteo and markets from coingecko, straight to your browser.' : 'Vantage only talks to your ship.', 'privacy open-meteo coingecko')])],
    system() {
      const l = L();
      return [
        group(null, [
          row('Install as an app', matchMedia('(display-mode: standalone)').matches ? h('span', { class: 'dim' }, 'Installed') : btn('pop', 'Install', installApp), 'pwa window home screen'),
          row('Connection', [h('span', { class: 'dot ' + (CH.live ? 'ok' : 'warn') }), h('span', { class: 'dim' }, CH.live ? 'Live' : 'Checking every 20s')], 'live polling status')]),
        group('Screens', Object.entries(l.devices || {}).map(([k, d]) => row(k.replace('x', ' × '), [h('span', { class: 'dim' }, k === DEVKEY ? 'This screen' : `${(d.windows || []).length} windows`), k !== DEVKEY ? btn(null, 'Forget', () => { delete l.devices[k]; commit(); }) : null], 'screen size layout device')), 'screens'),
        group('Backup', [
          row('Desktop layout', [btn(null, 'Export', () => { const b = new Blob([JSON.stringify(S.L, null, 2)], { type: 'application/json' }); h('a', { href: URL.createObjectURL(b), download: 'vantage-layout.json' }).click(); }),
            btn(null, 'Import', () => { const f = h('input', { type: 'file', accept: 'application/json' }); f.onchange = async () => { try { const j = JSON.parse(await f.files[0].text()); if (!j || j.v !== 1) throw 0; S.L = Object.assign(defLayout(), j); saveLayout(); setTimeout(() => location.reload(), 900); } catch { toast('Not a vantage layout', 'bad'); } }; f.click(); })], 'backup export import save restore'),
          row('Welcome tour', btn(null, 'Show', () => { l.welcomed = false; welcome(); }), 'intro help'),
          row('Start over', btn(null, 'Reset everything', async () => { if (!await confirmAct('Reset the whole desktop (windows, widgets, pins, clocks, notes, your themes)?')) return; S.L = defLayout(); S.L.widgets = defWidgets(); [...WM.wins.values()].forEach(closeWin); commit(); }, 'danger'), 'reset default clear')])];
    },
  };

  /* ---- drawing ---- */
  const typing = () => { const a = document.activeElement; return a && a !== find && body.contains(a) && a.matches('input:not([type=range]):not([type=checkbox]), select'); };
  function draw() {
    if (gone) return;
    const at = body.scrollTop, q = find.value.trim().toLowerCase(), cur = page || (slim ? null : 'look');
    pane.classList.toggle('slim', slim); pane.classList.toggle('in', !!(cur || q));
    clear(list, SPAGES.map(([k, t, ic]) => h('button', { class: k === cur && !q ? 'on' : '', 'data-page': k, 'aria-current': k === cur && !q ? 'page' : null, onclick: () => go(k) }, icon(ic), h('span', { class: 'grow' }, t), h('i', null, icon('chev')))));
    if (q) {
      const words = q.split(/\s+/), hits = [];
      for (const [k, t] of SPAGES) for (const g of PG[k]()) {
        const rows = [...g.querySelectorAll('[data-k]')].filter(r => { const s = `${t} ${g.dataset.k} ${r.dataset.k}`.toLowerCase(), ok = !r.classList.contains('snote') && words.every(x => s.includes(x)); if (!ok) r.remove(); return ok; });
        if (!rows.length) continue;
        g.removeAttribute('id'); const l = g.querySelector('.lbl'); if (l) l.remove();
        g.prepend(h('button', { class: 'lbl slk', onclick: () => go(k) }, t + (g.dataset.k ? ' › ' + g.dataset.k : ''))); hits.push(g);
      }
      clear(body, hits.length ? hits : h('div', { class: 'empty' }, 'Nothing found'));
    } else if (cur) clear(body, h('div', { class: 'sh', id: 'set-' + cur }, slim ? h('button', { class: 'btn ib', title: 'All settings', onclick: () => go(null) }, h('span', { class: 'sbk' }, icon('chev'))) : null, h('h2', null, SPAGES.find(x => x[0] === cur)[1])), PG[cur]());
    else clear(body);
    body.scrollTop = at;
  }
  w.onOpts = o => { const s = o && o.sec; if (s) go(SGROUPS[s] || s, SGROUPS[s] ? s : null); else draw(); };
  const ro = new ResizeObserver(() => { const s = pane.clientWidth > 0 && pane.clientWidth < 560; if (s !== slim) { slim = s; draw(); } });
  slim = inMobile() || pane.clientWidth > 0 && pane.clientWidth < 560;
  w.onOpts(w.opts); ro.observe(pane); loadRoot();
  const calm = () => { if (!typing()) draw(); }, offs = [on('desks', calm), on('wall', calm), on('shuffle', drawInfo)];
  return () => { gone = true; ro.disconnect(); offs.forEach(f => f()); };
};
