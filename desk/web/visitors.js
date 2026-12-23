/* vantage visitors: choose what people who aren't you see at your ship's address.
   what's saved here is all they get: a copy, with the icons and picture inside it */
'use strict';
SYS.visitors = { title: 'Visitors', icon: 'hand', w: 1020, h: 640 };
const FRONT = '/apps/vantage/front';
let VIS_ON = false; // picked in settings: turn it on once there's something to show
const PUB = new Map(); // desk -> its public page, or '' : asked once, as a stranger would
async function publicPage(desk) {
  if (PUB.has(desk)) return PUB.get(desk);
  const said = S.pub && S.pub[desk], d = S.byDesk[desk] || {}, own = (d.docket || {}).href || '', tries = [...new Set([said, own.startsWith('/apps/') ? '' : own.split(/[?#]/)[0], '/' + desk])].filter(u => u && isLocal(u));
  let hit = '';
  for (const u of tries) try {
    const c = new AbortController(), r = await fetch(u, { credentials: 'omit', signal: c.signal }), at = new URL(r.url).pathname; c.abort();
    if (r.ok && at.startsWith(u.split(/[?#]/)[0].replace(/\/$/, '')) && /html/.test(r.headers.get('content-type') || '')) { hit = u; break; }
  } catch { }
  PUB.set(desk, hit); return hit;
}
/* an icon small enough to keep in the page. visitors can't fetch it from apps behind the login */
async function bakeIcon(desk) {
  const a = appInfo(desk); if (!a) return {};
  const color = '#' + (/^[\da-f]{1,6}$/i.test(a.color || '') ? a.color.padStart(6, '0') : '26323e');
  let u = null; try { u = /^(https:\/\/|\/(?!\/)|data:image\/)/.test(a.image || '') ? await (ICON.ok.get(a.image) || loadIcon(a.image)) : null; } catch { }
  if (!u && isLocal(a.href)) u = await pageIcon(a).catch(() => null);
  if (!u) return { color };
  try {
    const i = new Image(); i.crossOrigin = 'anonymous'; await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = u; });
    const cv = h('canvas', { width: 144, height: 144 }), g = cv.getContext('2d'), w = i.naturalWidth || 144, hh = i.naturalHeight || 144, k = Math.max(144 / w, 144 / hh);
    g.drawImage(i, (144 - w * k) / 2, (144 - hh * k) / 2, w * k, hh * k);
    return { color, icon: cv.toDataURL('image/webp', .85) };
  } catch { return /^https:\/\//.test(a.image || '') ? { color, icon: a.image } : { color }; }
}
/* the ship's sigil on a dark shade of the accent. comets and moons have no official one:
   theirs is put together from the symbols of each part of the name */
async function bakeSigil(accent, me = our()) {
  const s = me.replace(/[~-]/g, ''), c = rgbHsl(hexRgb(accent)), bg = `hsl(${Math.round(c[0])}, ${Math.round(Math.min(c[1], 60))}%, 17%)`;
  needSigils(); for (let i = 0; i < 50 && !SIG.ready; i++) await new Promise(r => setTimeout(r, 100));
  const one = (p, size) => urbitSigil({ point: p, size, foreground: '#fff', background: bg, space: 'default' }).replace('viewbox', 'viewBox');
  try {
    let svg;
    if (s.length <= 12) svg = one(me, 128);
    else {
      const q = s.match(/.{12}/g), top = q.length > 2 ? 12 : 38;
      svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" fill="${bg}"/>` + q.map((x, i) => one(`~${x.slice(0, 6)}-${x.slice(6)}`, 52).replace('<svg', `<svg x="${12 + i % 2 * 52}" y="${top + (i >> 1) * 52}"`)).join('') + '</svg>';
    }
    return 'data:image/svg+xml,' + encodeURIComponent(svg);
  } catch { return null; }
}
/* link previews (discord, tlon) want a png and the ship's full address. tlon crops pictures to 2:1, so the sigil sits in a wide field of its own colour */
async function bakeCard(sigil) {
  try {
    const i = new Image(); await new Promise((ok, no) => { i.onload = ok; i.onerror = no; i.src = sigil; });
    const cv = h('canvas', { width: 1024, height: 512 }), g = cv.getContext('2d'); g.drawImage(i, 256, 0, 512, 512);
    const [r, gr, b] = g.getImageData(260, 4, 1, 1).data; g.fillStyle = `rgb(${r},${gr},${b})`; g.fillRect(0, 0, 1024, 512); g.drawImage(i, 256, 0, 512, 512); return cv.toDataURL('image/png');
  } catch { return null; }
}
const publicAt = () => location.protocol === 'https:' && /\.[a-z]{2,}$/i.test(location.hostname) && !/\.(local|lan|home|internal|localhost|ts\.net)$/i.test(location.hostname) ? location.origin : null;
async function dressLink(F) { F.card = F.sigil ? await bakeCard(F.sigil) : null; F.wide = F.card ? 'y' : null; const at = publicAt(); if (at) F.at = at; }
/* pages saved before previews had (wide) pictures get theirs without a visit to the editor */
async function mendFront() {
  if ([...WM.wins.values()].some(w => w.kind === 'visitors')) return;
  const F = await api('/front').catch(() => null); if (!F || typeof F !== 'object' || !F.sigil || F.card && F.wide) return;
  await dressLink(F); if (F.card && ![...WM.wins.values()].some(w => w.kind === 'visitors')) await post('/front', F).catch(() => { });
}
if (!FRAMED && !/[?&]nosave/.test(location.search)) setTimeout(mendFront, 9000);
/* links on the card: a full web address, or null. people leave off the https:// */
function webUrl(s) { s = String(s || '').trim(); if (!s || /\s/.test(s)) return null; try { const u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(s) ? s : 'https://' + s); return /^https?:$/.test(u.protocol) && /[^.]\.[^.]/.test(u.hostname) && !u.username && !u.password ? u.href : null; } catch { return null; } }
/* where people are found by a handle; anything else is a website */
const LINKS = {
  x: { name: 'X', pre: '@', ok: /^\w{1,15}$/, hosts: ['x.com', 'twitter.com'], url: n => 'https://x.com/' + n },
  github: { name: 'GitHub', pre: '@', ok: /^[a-z\d][a-z\d-]{0,38}$/i, hosts: ['github.com'], url: n => 'https://github.com/' + n },
  remilia: { name: 'RemiliaNET', pre: '~', ok: /^[\w.-]{1,40}$/, hosts: ['remilia.net'], url: n => 'https://www.remilia.net/~' + n },
  web: { name: 'Website', pre: '' },
};
/* what was typed or pasted (a handle, @handle or a whole address) as {kind, handle}, or null */
function readLink(kind, s) {
  s = String(s || '').trim(); if (!s) return null;
  const u = /[./]/.test(s) || kind === 'web' ? webUrl(s) : null, host = u && new URL(u).hostname.replace(/^(www|m|mobile)\./, '');
  for (const [k, L] of Object.entries(LINKS)) if (L.hosts && L.hosts.includes(host)) { const n = new URL(u).pathname.split('/').filter(Boolean); if (n.length === 1 && L.ok.test(n[0].replace(/^[@~]/, ''))) return { kind: k, handle: n[0].replace(/^[@~]/, '') }; }
  if (kind === 'web') return u ? { kind, handle: s } : null;
  const n = s.replace(/^[@~]+/, ''); return LINKS[kind].ok.test(n) ? { kind, handle: n } : null;
}
const linkUrl = l => l.kind === 'web' ? webUrl(l.handle) : LINKS[l.kind].url(l.handle);
/* start from the profile other ships already see */
async function aboutMe() {
  const out = { name: '', about: '', status: '' };
  try { const c = await scry('contacts', '/v1/self') || {}; out.name = factOf(c.nickname) || ''; out.about = factOf(c.bio) || ''; out.status = factOf(c.status) || ''; } catch { }
  return out;
}
const RANKS = { czar: 'galaxy', king: 'star', duke: 'planet', earl: 'moon', pawn: 'comet' };

VIEWS.visitors = root => {
  const p = S.L.prefs, side = h('div', { class: 'vsd' }), fr = h('iframe', { src: FRONT, title: 'Preview' });
  root.append(h('div', { class: 'pane vis' }, side, h('div', { class: 'vpv' }, fr)));
  let F = null, RT = null, found = null, state = '', gone = false;
  const link = h('div', { class: 'vln' }), embed = () => clear(link, h('div', null, h('small', null, our()), h('b', null, F.name || our()), F.status ? h('span', null, F.status) : null, F.about ? h('span', null, F.about) : null), F.sigil ? h('img', { src: F.sigil, alt: '' }) : null);
  const show = () => { if (F) { link.style.borderLeftColor = F.accent; embed(); } try { if (F) fr.contentWindow.postMessage({ front: F }, location.origin); } catch { } };
  fr.addEventListener('load', show);
  const note = h('span', { class: 'faint' }), say = x => { state = x; note.textContent = x; };
  const send = async () => { try { await post('/front', F); say('Saved'); return true; } catch { say(''); toast('Not saved', 'bad'); return false; } };
  const later = debounce(send, 600), save = redraw => { say('…'); show(); later(); if (redraw) draw(); };
  const isOn = () => !!(RT && RT.on && RT.guest === FRONT);
  const flip = async () => {
    const to = !isOn();
    if (to && !await send()) return;
    if (to && RT.guest !== FRONT) { p.visPrev = [RT.on, RT.guest]; saveLayout(); }
    const [on0, g0] = p.visPrev || [true, RT.hawk ? '/-' : ''];
    try { await post('/root', to ? { on: true, guest: FRONT } : { on: on0, guest: g0 === FRONT ? '' : g0 }); RT = await api('/root'); toast(to ? 'Visitors now see this page' : 'Visitors no longer see this page', 'ok'); } catch { toast('Could not change it', 'bad'); }
    draw();
  };
  const addApp = async (desk, href) => { const a = appInfo(desk); F.apps.push({ title: a.title, href, desk, ...await bakeIcon(desk) }); save(true); };
  const shot = async () => { // the wallpaper as it is now; later ones stay yours
    try {
      const u = wallNow() !== 'image' ? null : p.wall === 'shuffle' ? SHUF.url() : p.wallUrl || (p.wallAt ? API + '/wall?v=' + p.wallAt : null); if (!u) return choose();
      let b; try { b = await (await fetch(u)).blob(); } catch { return choose(); }
      await poster(b);
    } catch { toast('Could not use that picture', 'bad'); }
  };
  const poster = async b => {
    const r = await req(API + '/poster', { method: 'POST', body: await shrink(b), headers: { 'content-type': 'image/jpeg' } }); if (!r.ok) throw new Error('http ' + r.status);
    F.poster = Date.now(); F.wall = 'image'; F.dim = p.wallDim === undefined ? 45 : p.wallDim; save(true);
  };
  const choose = () => h('input', { type: 'file', accept: 'image/*', onchange: e => e.target.files[0] && poster(e.target.files[0]).catch(() => toast('Could not use that picture', 'bad')) }).click();
  const tint = async () => { const had = !!F.sigil || F.sigil === undefined, at = F.accent, u = await bakeSigil(at); if (at !== F.accent) return; F.sig = u; F.sigil = had ? u : null; await dressLink(F); };
  const colours = async () => { F.accent = SHUF.accent(); F.accent2 = p.accent2; F.light = !!p.light; await tint(); save(true); };

  const appRow = (a, i) => h('div', { class: 'vap' }, h('span', { class: 'ai', style: { backgroundColor: a.color || '#26323e', backgroundImage: a.icon ? `url("${a.icon}")` : null } }, a.icon ? '' : (a.title || '?')[0].toUpperCase()),
    h('input', { class: 'inp grow', value: a.title, 'aria-label': 'Name', oninput: e => { a.title = e.target.value || '?'; save(); } }), h('span', { class: 'mono faint ell', title: a.href }, a.href.replace(/^https?:\/\//, '')),
    h('button', { class: 'wb', title: 'Move up', disabled: !i, onclick: () => { F.apps.splice(i - 1, 0, F.apps.splice(i, 1)[0]); save(true); } }, '↑'), h('button', { class: 'wb', title: 'Remove', onclick: () => { F.apps.splice(i, 1); save(true); } }, icon('x')));
  /* up to four links, typed freely: only whole ones are saved */
  let ln = null;
  const lnSave = () => { F.links = ln.map(x => readLink(x.kind, x.text)).filter(Boolean).map(l => ({ ...l, url: linkUrl(l) })); save(); };
  const linkRows = () => {
    ln = ln || (Array.isArray(F.links) ? F.links : []).slice(0, 4).map(x => LINKS[x.kind] ? { kind: x.kind, text: x.handle } : { kind: 'web', text: x.url });
    return [ln.map((x, i) => {
      const L = LINKS[x.kind], put = h('input', { class: 'inp', placeholder: L.pre ? 'you' : 'yoursite.com', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': L.name, value: x.text, oninput: e => { x.text = e.target.value; put.classList.remove('bad'); lnSave(); },
        onchange: () => { const l = readLink(x.kind, x.text); put.classList.toggle('bad', !!x.text.trim() && !l); if (l && (l.kind !== x.kind || l.handle !== x.text)) { x.kind = l.kind; x.text = l.handle; lnSave(); draw(); } } });
      return h('div', { class: 'row vlk' }, h('select', { class: 'inp', 'aria-label': 'Where', onchange: e => { x.kind = e.target.value; lnSave(); draw(); const s = $$('.vlk .inp:not(select)', side)[i]; if (s) s.focus(); } }, Object.entries(LINKS).map(([k, v]) => h('option', { value: k, selected: k === x.kind }, v.name))),
        h('label', { class: 'vlh grow' }, L.pre ? h('span', null, L.pre) : null, put),
        h('button', { class: 'wb', title: 'Move up', disabled: !i, onclick: () => { ln.splice(i - 1, 0, ln.splice(i, 1)[0]); lnSave(); draw(); } }, '↑'), h('button', { class: 'wb', title: 'Remove', onclick: () => { ln.splice(i, 1); lnSave(); draw(); } }, icon('x')));
    }), ln.length < 4 ? h('div', { class: 'row' }, h('button', { class: 'btn vladd', onclick: () => { ln.push({ kind: Object.keys(LINKS).find(k => !ln.some(x => x.kind === k)) || 'web', text: '' }); draw(); const all = $$('.vlk .inp:not(select)', side); all[all.length - 1].focus(); } }, icon('plus'), 'Link')) : null];
  };
  const addLink = () => {
    const t = h('input', { class: 'inp', placeholder: 'Name', style: { width: '96px' } }), u = h('input', { class: 'inp grow', placeholder: '/page or https://…', spellcheck: 'false', onkeydown: e => { if (e.key === 'Enter') go(); } });
    const go = () => { const x = u.value.trim(), ok = isLocal(x) || /^https?:\/\/[^/]+\.[^/]+/.test(x); if (!ok) return toast('Start with / for a page on this ship, or https://', 'bad'); F.apps.push({ title: t.value.trim() || x.replace(/^https?:\/\/(www\.)?|\/+$|^\/+/g, '') || x, href: x, color: '#26323e' }); save(true); };
    return h('div', { class: 'row' }, t, u, h('button', { class: 'btn ib', title: 'Add', onclick: go }, icon('plus')));
  };
  const draw = () => {
    if (gone) return; if (!F || !RT) return clear(side, busy());
    const at = side.scrollTop, more = found && found.filter(([, u]) => !F.apps.some(a => a.href === u));
    clear(side,
      h('div', { class: 'acss' }, sw('Show to visitors', isOn(), flip)),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: FRONT, target: '_blank' }, icon('pop'), 'View as visitor'), note),
      h('div', { class: 'lbl' }, 'Apps'),
      F.apps.map(appRow),
      !found ? h('div', { class: 'faint' }, h('span', { class: 'spin' }), ' Looking for public pages') : more.length ? h('div', { class: 'vmore' }, more.map(([d, u]) => h('button', { class: 'btn', title: u, onclick: () => d ? addApp(d, u) : (F.apps.push({ title: 'Hawk', href: u, color: '#26323e' }), save(true)) }, icon('plus'), d ? appInfo(d).title : 'Hawk'))) : null,
      addLink(),
      h('div', { class: 'lbl' }, 'Page'),
      h('input', { class: 'inp', placeholder: our(), value: F.name || '', 'aria-label': 'Name', oninput: e => { F.name = e.target.value; save(); } }),
      h('input', { class: 'inp', placeholder: 'Status', value: F.status || '', oninput: e => { F.status = e.target.value; save(); } }),
      h('textarea', { class: 'inp', rows: 3, placeholder: 'About you', oninput: e => { F.about = e.target.value; save(); } }, F.about || ''),
      h('div', { class: 'lbl' }, 'Links'), linkRows(),
      h('div', { class: 'lbl' }, 'Look'),
      h('div', { class: 'seg' }, [['isoline', 'Contours'], ['image', 'Picture'], ['none', 'Plain']].map(([k, l]) => h('button', { class: (F.wall || 'isoline') === k ? 'on' : '', onclick: () => { if (k === 'image' && !F.poster) return shot(); F.wall = k; save(true); } }, l))),
      F.wall === 'image' ? h('div', { class: 'row', style: { flexWrap: 'wrap' } }, wallNow() === 'image' ? h('button', { class: 'btn', onclick: shot }, icon('image'), 'Use my wallpaper') : null, h('button', { class: 'btn', onclick: choose }, icon('up'), 'Choose'),
        h('input', { type: 'range', title: 'Darken', min: 0, max: 90, value: F.dim == null ? 45 : F.dim, style: { flex: 1, minWidth: '80px' }, oninput: e => { F.dim = +e.target.value; save(); } })) : null,
      h('div', { class: 'row' }, h('input', { type: 'color', value: F.accent, title: 'Colour', oninput: e => { F.accent = e.target.value; save(); tint().then(() => save()); } }), h('button', { class: 'btn', onclick: colours }, 'Use my colours')),
      h('div', { class: 'acss' }, sw('Light mode', F.light, () => { F.light = !F.light; save(true); }), sw('Clock', F.clock !== false, () => { F.clock = F.clock === false; save(true); }), F.sig ? sw('Sigil', !!F.sigil, () => { F.sigil = F.sigil ? null : F.sig; dressLink(F).then(() => save(true)); }) : null),
      h('div', { class: 'lbl' }, 'When shared'), link);
    note.textContent = state; side.scrollTop = at;
  };
  (async () => {
    try { [F, RT] = await Promise.all([api('/front'), api('/root')]); } catch { return clear(side, h('div', { class: 'empty' }, 'Could not read')); }
    const fresh = !F || typeof F !== 'object', want = VIS_ON || isOn(); VIS_ON = false;
    F = fresh ? { v: 1, accent: SHUF.accent(), accent2: p.accent2, light: !!p.light, wall: 'isoline', clock: true, apps: [], ...await aboutMe() } : { apps: [], ...F };
    const vt = S.vitals || {}; F.rank = RANKS[vt.class] || ''; F.sponsor = vt.sponsor && vt.sponsor !== our() ? vt.sponsor : '';
    const bare = !F.card || !F.wide || !F.at && publicAt(); await tint(); draw(); show(); if (!fresh && bare) later();
    const ds = S.desks.filter(d => d.zest === 'live' && d.docket && d.desk !== 'vantage'), out = []; let i = 0;
    await Promise.all([...Array(4)].map(async () => { while (i < ds.length && !gone) { const d = ds[i++].desk, u = await publicPage(d); if (u) out.push([d, u]); } }));
    out.sort((a, b) => a[1].localeCompare(b[1]));
    if (fresh) for (const [d, u] of out) if (!F.apps.some(a => a.href === u)) F.apps.push({ title: appInfo(d).title, href: u, desk: d, ...await bakeIcon(d) }); // a first page starts with what anyone can already open
    if (RT.hawk && !out.some(x => x[1] === '/-')) out.push([null, '/-']);
    found = out; if (gone) return; show(); draw();
    if (want && !isOn()) await flip(); else if (fresh && want) await send();
  })();
  draw();
  return () => { gone = true; };
};
