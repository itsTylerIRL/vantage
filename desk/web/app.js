'use strict';
/* vantage: a desktop for your ship.
   window manager, taskbar, tray, launcher, widgets, and native apps
   (explorer, app center, monitor, settings). no build step. */

const BASE = '/apps/vantage', API = BASE + '/api';

/* ================= dom helpers ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value' || k === 'checked' || k === 'selected') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  add(e, kids);
  return e;
}
function add(e, ...kids) {
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}
const clear = (e, ...kids) => { e.replaceChildren(); return add(e, ...kids); };
const rid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };

/* icons: trusted constant svg only */
const P = {
  logo: '<path d="M3 4 12 21 21 4" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="4" r="2" fill="currentColor"/>',
  search: '<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="m16 16 5 5" stroke="currentColor" stroke-width="2"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z M10 20h4" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  x: '<path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2"/>',
  min: '<path d="M5 18h14" stroke="currentColor" stroke-width="2"/>',
  max: '<rect x="5" y="5" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"/>',
  restore: '<path d="M8 8V5h11v11h-3" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="5" y="8" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  pop: '<path d="M13 5h6v6M19 5l-8 8M17 14v5H5V7h5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  info: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 11v6M12 7.5v.5" stroke="currentColor" stroke-width="2"/>',
  pin: '<path d="M9 4h6l-1 6 3 3v1H7v-1l3-3zM12 14v6" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  gear: '<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" stroke="currentColor" stroke-width="1.8"/>',
  pulse: '<path d="M3 12h4l2-6 4 12 2-6h6" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  grid: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  store: '<path d="M4 9h16l-1 11H5zM8 9V7a4 4 0 0 1 8 0v2" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  sliders: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="1.8"/><circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="10" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  term: '<path d="M4 5h16v14H4z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m7 10 3 2-3 2M12 15h5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  folder: '<path d="M3 6h7l2 2h9v11H3z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  file: '<path d="M6 3h8l4 4v14H6z M14 3v4h4" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  chev: '<path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2"/>',
  chevd: '<path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2"/>',
  refresh: '<path d="M19 11a7 7 0 1 0-2 6M19 5v6h-6" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2"/>',
  dots: '<circle cx="6" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="18" cy="12" r="1.6" fill="currentColor"/>',
  ota: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  net: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
  home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  copy: '<rect x="8" y="8" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 8V4H4v12h4" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  layers: '<path d="m12 4 9 5-9 5-9-5zM3 14l9 5 9-5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  power: '<path d="M12 3v8M7 6a7 7 0 1 0 10 0" fill="none" stroke="currentColor" stroke-width="1.8"/>',
};
const icon = (n, cls) => { const s = h('span', { class: 'ico' + (cls ? ' ' + cls : '') }); s.innerHTML = '<svg viewBox="0 0 24 24">' + (P[n] || '') + '</svg>'; return s; };

/* ================= time / format ================= */
const pad2 = n => String(n).padStart(2, '0');
function fmtTime(d, tz, secs, h24) {
  try {
    return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: secs ? '2-digit' : undefined, hour12: !h24, timeZone: tz }).format(d);
  } catch { return '--:--'; }
}
function tzOffset(tz, d = new Date()) {
  try {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' }).formatToParts(d);
    return (p.find(x => x.type === 'timeZoneName') || {}).value || '';
  } catch { return ''; }
}
function ago(ms) {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return Math.floor(s) + 's';
  if (s < 3600) return Math.floor(s / 60) + 'm';
  if (s < 86400) return Math.floor(s / 3600) + 'h';
  if (s < 86400 * 30) return Math.floor(s / 86400) + 'd';
  return new Date(ms).toLocaleDateString();
}
const fmtDate = sec => sec ? new Date(sec * 1000).toLocaleString(undefined, { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
function bytes(n) {
  if (n == null) return '—';
  const u = ['B', 'kB', 'MB', 'GB']; let i = 0;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return (i ? n.toFixed(n < 10 ? 2 : 1) : n) + ' ' + u[i];
}
const shortHash = hsh => hsh ? hsh.split('.').slice(-2).join('.') : '—';
const fmtUsd = v => v == null ? '—' : '$' + v.toLocaleString(undefined, { maximumFractionDigits: v < 10 ? 4 : 0 });
const shortShip = s => s && s.length > 28 ? s.slice(0, 7) + '_' + s.slice(-6) : s;

/* ================= network ================= */
const NET = { ok: true, lat: null, hist: [], authLost: false, fails: 0 };
async function req(url, opt = {}) {
  const t0 = performance.now();
  let r;
  try { r = await fetch(url, { credentials: 'include', ...opt }); }
  catch (e) { netFail(); throw e; }
  if (r.redirected && r.url.includes('/~/login')) { NET.authLost = true; renderTray(); throw new Error('auth'); }
  NET.ok = true; NET.fails = 0; NET.authLost = false;
  NET.lat = Math.round(performance.now() - t0);
  return r;
}
function netFail() { NET.fails++; if (NET.fails > 1) NET.ok = false; renderTray(); }
async function api(path, opt) {
  const r = await req(API + path, opt);
  if (r.status === 204) return null;
  if (!r.ok) throw new Error('http ' + r.status);
  const ct = r.headers.get('content-type') || '';
  return ct.includes('json') ? r.json() : r.text();
}
const post = (path, body) => api(path, { method: 'POST', body: body == null ? '' : JSON.stringify(body), headers: { 'content-type': 'application/json' } });
async function scry(app, path) {
  const r = await req(`/~/scry/${app}${path}.json`);
  if (!r.ok) throw new Error('scry ' + r.status);
  return r.json();
}

/* ================= state ================= */
const S = {
  desks: [], byDesk: {}, vitals: null,
  hark: { yarns: [], n: 0 },
  allies: {}, treaties: {},
  crypto: null, weather: null,
  L: null, // layout (persisted in the agent)
};
const SYS = {
  explorer: { title: 'Explorer', icon: 'layers', w: 980, h: 620 },
  center: { title: 'App Center', icon: 'store', w: 900, h: 600 },
  monitor: { title: 'System Monitor', icon: 'pulse', w: 860, h: 600 },
  settings: { title: 'Settings', icon: 'gear', w: 720, h: 600 },
};
const ACCENTS = ['#8be9fd', '#50fa7b', '#ffb86c', '#ff79c6', '#bd93f9', '#ff5555', '#f1fa8c', '#eaeaea'];
const WALLS = ['isoline', 'none'];
const DEF_ACCENT = '#8be9fd';
function defLayout() {
  return {
    v: 1, pinned: ['sys:explorer', 'sys:center', 'webterm', 'groups', 'sys:monitor'],
    windows: [], widgets: [],
    clocks: [{ tz: 'UTC', label: 'UTC' }, { tz: 'America/New_York', label: 'New York' }, { tz: 'Europe/London', label: 'London' }, { tz: 'Asia/Tokyo', label: 'Tokyo' }],
    notes: {}, weather: null,
    prefs: { theme: 3, accent: DEF_ACCENT, wall: 'isoline', motion: true, seconds: false, h24: true, widgets: true, units: 'f' },
    recent: [],
    geo: {}, // per app: where and how big its window last was
  };
}
function defWidgets() {
  const W = $('#work').clientWidth, x = Math.max(16, W - 296);
  return [
    { id: rid(), type: 'clock', x, y: 16 },
    { id: rid(), type: 'vitals', x, y: 206 },
    { id: rid(), type: 'crypto', x: x - 266, y: 16 },
    { id: rid(), type: 'weather', x: x - 266, y: 170 },
    { id: rid(), type: 'notifs', x: x - 266, y: 330 },
    { id: rid(), type: 'notes', x, y: 420 },
  ];
}
let saveLocalOnly = new URLSearchParams(location.search).has('nosave'); // ?nosave: try things without touching the saved desktop
const TAB = rid();
let savedAt = 0;
const saveLayout = debounce(() => {
  persistWindows();
  S.L.at = savedAt = Date.now(); S.L.by = TAB;
  const body = JSON.stringify(S.L);
  try { localStorage.setItem('vantage-layout', body); } catch { }
  if (saveLocalOnly) return;
  req(API + '/layout', { method: 'POST', body, headers: { 'content-type': 'application/json' } }).catch(() => { });
}, 800);

/* ================= desks / apps ================= */
const appKey = w => w.kind === 'app' ? w.desk : 'sys:' + w.kind;
function appInfo(key) {
  if (key.startsWith('sys:')) {
    const k = key.slice(4), s = SYS[k];
    return s ? { key, sys: k, title: s.title, icon: s.icon } : null;
  }
  const d = S.byDesk[key];
  if (!d) return null;
  const k = d.docket || {};
  return { key, desk: key, title: k.title || key, href: k.href, image: k.image, color: k.color, live: d.zest === 'live', d };
}
function appIcon(key, cls = '') {
  const a = appInfo(key);
  if (!a) return h('span', { class: 'ai ' + cls, style: { background: '#333' } }, '?');
  if (a.sys) return h('span', { class: 'ai sys ' + cls }, icon(a.icon));
  const bg = a.color ? '#' + a.color.padStart(6, '0') : '#26323e';
  const el = h('span', { class: 'ai ' + cls, style: { backgroundColor: bg } });
  if (a.image && /^(https:\/\/|\/)/.test(a.image)) {
    const img = new Image();
    img.onload = () => { el.style.backgroundImage = `url("${a.image.replace(/"/g, '%22')}")`; el.textContent = ''; };
    img.src = a.image;
  }
  el.textContent = (a.title || '?').slice(0, 1).toUpperCase();
  return el;
}
const launchable = d => d.zest === 'live' && d.docket && d.docket.href && d.desk !== 'vantage';
async function loadDesks() {
  try {
    const ds = await api('/desks');
    ds.sort((a, b) => ((a.docket && a.docket.title) || a.desk).localeCompare((b.docket && b.docket.title) || b.desk));
    S.desks = ds; S.byDesk = Object.fromEntries(ds.map(d => [d.desk, d]));
    checkUpdate();
    emit('desks');
  } catch { }
}
/* this page is stale once %vantage's desk hash moves: offer a reload */
let bootHash = null, updShown = false;
function checkUpdate() {
  const v = S.byDesk.vantage; if (!v) return;
  if (!bootHash) { bootHash = v.hash; return; }
  if (v.hash === bootHash || updShown) return;
  updShown = true;
  const t = h('div', { class: 'toast ok', style: { display: 'flex', alignItems: 'center', gap: '10px' } },
    h('span', { class: 'grow' }, 'Vantage was updated on your ship'),
    h('button', { class: 'btn pri', onclick: () => { persistWindows(); location.reload(); } }, 'Reload'));
  $('#toasts').append(t);
}
/* another tab (or device) saved newer settings: take them, keep our own windows */
async function syncLayout() {
  if (saveLocalOnly || document.hidden) return;
  try {
    const r = await api('/layout');
    if (!r || r.by === TAB || !(r.at > savedAt)) return;
    savedAt = r.at;
    const mine = S.L.windows;
    S.L = Object.assign(defLayout(), r, { windows: mine });
    S.L.prefs = Object.assign(defLayout().prefs, r.prefs || {});
    applyPrefs(); renderWidgets(); renderTasks(); renderTray();
  } catch { }
}
async function loadVitals() {
  try {
    const t0 = performance.now();
    S.vitals = await api('/vitals');
    NET.hist.push(Math.round(performance.now() - t0)); if (NET.hist.length > 60) NET.hist.shift();
    emit('vitals');
  } catch { emit('vitals'); }
}
async function loadHark() {
  try {
    const c = await scry('hark', '/all/latest');
    const ys = Object.values(c.yarns || {}).sort((a, b) => b.time - a.time);
    S.hark = { yarns: ys, n: ys.length };
    emit('hark');
  } catch { }
}

/* tiny pub/sub so open views redraw when data lands */
const subs = {};
const on = (ev, f) => { (subs[ev] = subs[ev] || new Set()).add(f); return () => subs[ev].delete(f); };
const emit = ev => { (subs[ev] || []).forEach(f => { try { f(); } catch (e) { console.error(e); } }); };

/* ================= toasts / menus / popups ================= */
function toast(msg, kind = '') {
  const t = h('div', { class: 'toast ' + kind }, msg);
  $('#toasts').append(t);
  setTimeout(() => t.remove(), 4200);
}
let popEl = null, popOwner = null;
function closePop() { if (popEl) { popEl.remove(); popEl = null; if (popOwner) popOwner.classList.remove('on'); popOwner = null; } }
function openPop(el, x, y, owner) {
  closePop();
  popEl = el; popOwner = owner || null;
  if (owner) owner.classList.add('on');
  document.body.append(el);
  const r = el.getBoundingClientRect();
  el.style.left = clamp(x, 4, innerWidth - r.width - 4) + 'px';
  el.style.top = clamp(y, 4, innerHeight - r.height - 4) + 'px';
}
function menu(x, y, items, owner) {
  const m = h('div', { class: 'pop menu' });
  for (const it of items) {
    if (!it) continue;
    if (it === '-') { m.append(h('div', { class: 'msep' })); continue; }
    if (it.head) { m.append(h('div', { class: 'mhd lbl' }, it.head)); continue; }
    m.append(h('button', {
      class: 'mi' + (it.danger ? ' danger' : ''), disabled: it.disabled,
      onclick: e => { e.stopPropagation(); closePop(); it.on && it.on(); }
    }, it.icon ? icon(it.icon) : h('span', { class: 'ico' }), it.label, it.k ? h('span', { class: 'k' }, it.k) : null));
  }
  openPop(m, x, y, owner);
}
function popUnder(btn, el) { const r = btn.getBoundingClientRect(); openPop(el, r.right - 10 > innerWidth / 2 ? r.right - el.offsetWidth : r.left, r.bottom + 4, btn); const rr = el.getBoundingClientRect(); el.style.left = clamp(r.right - rr.width, 4, innerWidth - rr.width - 4) + 'px'; }
document.addEventListener('pointerdown', e => { if (popEl && !popEl.contains(e.target) && !(popOwner && popOwner.contains(e.target))) closePop(); }, true);
async function confirmAct(msg) { return window.confirm(msg); }

/* ================= window manager ================= */
const WM = { wins: new Map(), z: 100, focus: null };
const area = () => { const w = $('#work'); return { W: w.clientWidth, H: w.clientHeight }; };
const SNAPS = {
  max: (W, H) => [0, 0, W, H], l: (W, H) => [0, 0, W / 2, H], r: (W, H) => [W / 2, 0, W / 2, H],
  tl: (W, H) => [0, 0, W / 2, H / 2], tr: (W, H) => [W / 2, 0, W / 2, H / 2], bl: (W, H) => [0, H / 2, W / 2, H / 2], br: (W, H) => [W / 2, H / 2, W / 2, H / 2],
};
function geom(w) {
  const { W, H } = area();
  if (w.mode !== 'normal' && SNAPS[w.mode]) return SNAPS[w.mode](W, H).map(Math.round);
  const ww = clamp(w.w, Math.min(260, W), W), hh = clamp(w.h, Math.min(120, H), H);
  // dragged by hand: may hang off an edge. otherwise: shrink and shift to fit
  // the screen, keeping the size the app asked for (w.w, w.h) for bigger screens
  if (w.loose) return [clamp(w.x, 60 - ww, W - 60), clamp(w.y, 0, H - 28), ww, hh];
  return [clamp(w.x, 0, W - ww), clamp(w.y, 0, H - hh), ww, hh];
}
function place(w) {
  const [x, y, ww, hh] = geom(w);
  Object.assign(w.el.style, { left: x + 'px', top: y + 'px', width: ww + 'px', height: hh + 'px', zIndex: w.z });
  w.el.classList.toggle('max', w.mode === 'max');
  w.el.classList.toggle('snapped', w.mode !== 'normal' && w.mode !== 'max');
  w.el.classList.toggle('min', !!w.min);
  const mb = $('.wb.mx', w.el); if (mb) clear(mb, icon(w.mode === 'max' ? 'restore' : 'max'));
}
function winTitle(w) {
  if (w.kind === 'app') { const a = appInfo(w.desk); return a ? a.title : w.desk; }
  return SYS[w.kind] ? SYS[w.kind].title : w.kind;
}
function cascade() {
  const n = WM.wins.size % 8, { W, H } = area();
  return { x: Math.round(W * 0.12) + n * 26, y: Math.round(H * 0.06) + n * 24 };
}
function openWin(spec) {
  const { W, H } = area();
  const s = SYS[spec.kind];
  // reopen an app where, and as big as, it was last time; else cascade
  const g = !spec.restoring && S.L.geo && S.L.geo[appKey(spec)];
  let at = cascade();
  if (g) {
    at = { x: g.x, y: g.y, w: g.w, h: g.h, mode: g.mode || 'normal' };
    while ([...WM.wins.values()].some(o => appKey(o) === appKey(spec) && o.x === at.x && o.y === at.y)) { at.x += 26; at.y += 24; }
  }
  const w = Object.assign({
    id: rid(), mode: 'normal', min: false,
    w: Math.min(s ? s.w : 1100, W - 40), h: Math.min(s ? s.h : 720, H - 30),
  }, at, spec);
  w.z = ++WM.z;
  const titleEl = h('span', { class: 'ttl' }, winTitle(w));
  const subEl = h('span', { class: 'sub grow' });
  const bar = h('div', { class: 'wt' },
    appIcon(appKey(w)), titleEl, subEl,
    w.kind === 'app' ? h('button', { class: 'wb', title: 'Inspect', onclick: () => inspect(w.desk) }, icon('info')) : null,
    w.kind === 'app' ? h('button', { class: 'wb', title: 'Open in tab', onclick: () => popOut(w) }, icon('pop')) : null,
    h('button', { class: 'wb', title: 'Minimize', onclick: () => minimize(w) }, icon('min')),
    h('button', { class: 'wb mx', title: 'Maximize', onclick: () => toggleMax(w) }, icon('max')),
    h('button', { class: 'wb x', title: 'Close', onclick: () => closeWin(w) }, icon('x')));
  const body = h('div', { class: 'wbody' });
  const el = h('div', { class: 'win', 'data-id': w.id }, bar, body,
    ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(d => h('div', { class: 'rz ' + d, 'data-d': d })));
  Object.assign(w, { el, body, titleEl, subEl, bar });
  el.addEventListener('pointerdown', () => focusWin(w), true);
  bar.addEventListener('pointerdown', e => { if (!e.target.closest('.wb')) dragStart(e, w); });
  bar.addEventListener('dblclick', e => { if (!e.target.closest('.wb')) toggleMax(w); });
  bar.addEventListener('contextmenu', e => { e.preventDefault(); winMenu(w, e.clientX, e.clientY); });
  $$('.rz', el).forEach(r => r.addEventListener('pointerdown', e => resizeStart(e, w, r.dataset.d)));
  $('#wins').append(el);
  WM.wins.set(w.id, w);
  place(w);
  mountContent(w);
  if (!spec.restoring) { focusWin(w); touchRecent(appKey(w)); saveLayout(); }
  renderTasks();
  return w;
}
function mountContent(w) {
  if (w.kind === 'app') {
    const a = appInfo(w.desk);
    const url = w.url || (a && a.href) || '/apps/' + w.desk + '/';
    const ld = h('div', { class: 'loading' }, 'LOADING ' + w.desk.toUpperCase());
    const fr = h('iframe', { src: url, allow: 'clipboard-read; clipboard-write; fullscreen; autoplay; microphone; camera; geolocation; display-capture' });
    fr.addEventListener('load', () => { ld.remove(); hookFrame(w, fr); });
    w.frame = fr;
    add(w.body, ld, fr);
  } else {
    const view = VIEWS[w.kind];
    w.cleanup = view ? view(w.body, w) : null;
  }
}
function hookFrame(w, fr) {
  try {
    const cw = fr.contentWindow, doc = cw.document;
    doc.addEventListener('pointerdown', () => focusWin(w), true);
    doc.addEventListener('keydown', globalKeys, true);
    const upd = () => {
      try {
        const loc = cw.location;
        w.url = loc.pathname + loc.search + loc.hash;
        w.subEl.textContent = doc.title && doc.title !== winTitle(w) ? doc.title : '';
        saveLayout();
      } catch { }
    };
    upd();
    cw.addEventListener('hashchange', upd);
    cw.addEventListener('popstate', upd);
    const ps = cw.history.pushState;
    cw.history.pushState = function () { const r = ps.apply(this, arguments); setTimeout(upd); return r; };
    new MutationObserver(upd).observe(doc.querySelector('title') || doc.head, { childList: true, subtree: true, characterData: true });
  } catch { /* cross-origin app: nothing to hook */ }
}
function focusWin(w) {
  if (!w) { WM.focus = null; $$('.win.focused').forEach(e => e.classList.remove('focused')); renderTasks(); renderAppName(); return; }
  if (w.min) { w.min = false; }
  if (WM.focus !== w || +w.el.style.zIndex !== WM.z) { w.z = ++WM.z; }
  WM.focus = w;
  $$('.win.focused').forEach(e => e !== w.el && e.classList.remove('focused'));
  w.el.classList.add('focused');
  place(w);
  renderTasks(); renderAppName();
  if (document.body.classList.contains('mobile')) renderMobile();
}
function topWin(except) {
  let best = null;
  for (const w of WM.wins.values()) if (w !== except && !w.min && (!best || w.z > best.z)) best = w;
  return best;
}
function minimize(w) { w.min = true; place(w); if (WM.focus === w) focusWin(topWin(w)); renderTasks(); saveLayout(); }
function rememberGeo(w) {
  if (!S.L.geo) S.L.geo = {};
  S.L.geo[appKey(w)] = { x: Math.round(w.x), y: Math.round(w.y), w: Math.round(w.w), h: Math.round(w.h), mode: w.mode };
}
function toggleMax(w) {
  w.el.classList.add('anim');
  w.mode = w.mode === 'max' ? 'normal' : 'max';
  place(w); setTimeout(() => w.el.classList.remove('anim'), 180); rememberGeo(w); saveLayout();
}
function snapTo(w, mode) { w.el.classList.add('anim'); w.mode = mode; place(w); setTimeout(() => w.el.classList.remove('anim'), 180); rememberGeo(w); saveLayout(); }
function closeWin(w) {
  if (w.cleanup) try { w.cleanup(); } catch { }
  if (!document.body.classList.contains('mobile')) rememberGeo(w);
  w.el.remove(); WM.wins.delete(w.id);
  if (WM.focus === w) focusWin(topWin());
  renderTasks(); saveLayout();
  if (document.body.classList.contains('mobile')) renderMobile();
}
function popOut(w) { const a = appInfo(w.desk); window.open(w.url || (a && a.href), '_blank', 'noopener'); }
function fullscreen(w) { (w.el.requestFullscreen ? w.el.requestFullscreen() : Promise.reject()).catch(() => toggleMax(w)); }
function reloadWin(w) {
  if (w.frame) { try { w.frame.contentWindow.location.reload(); } catch { w.frame.src = w.frame.src; } }
  else { if (w.cleanup) w.cleanup(); w.body.replaceChildren(); mountContent(w); }
}
function winMenu(w, x, y) {
  menu(x, y, [
    w.kind === 'app' ? { label: 'Inspect', icon: 'info', on: () => inspect(w.desk) } : null,
    { label: 'Reload', icon: 'refresh', on: () => reloadWin(w) },
    w.kind === 'app' ? { label: 'Open in new tab', icon: 'pop', on: () => popOut(w) } : null,
    { label: 'Full screen', icon: 'expand', on: () => fullscreen(w) },
    '-',
    { head: 'Snap' },
    { label: 'Maximize', on: () => snapTo(w, 'max'), k: 'drag ↑' },
    { label: 'Left half', on: () => snapTo(w, 'l'), k: 'drag ←' },
    { label: 'Right half', on: () => snapTo(w, 'r'), k: 'drag →' },
    { label: 'Top left / right', on: () => snapTo(w, 'tl') },
    { label: 'Restore', on: () => snapTo(w, 'normal'), disabled: w.mode === 'normal' },
    '-',
    { label: isPinned(appKey(w)) ? 'Unpin from taskbar' : 'Pin to taskbar', icon: 'pin', on: () => togglePin(appKey(w)) },
    { label: 'Minimize', icon: 'min', on: () => minimize(w) },
    { label: 'Close', icon: 'x', on: () => closeWin(w), danger: true },
  ]);
}
/* drag with snapping */
function snapZone(cx, cy) {
  const wr = $('#work').getBoundingClientRect(), x = cx - wr.left, y = cy - wr.top, E = 6, C = 80;
  if (y <= 2) return 'max';
  if (x <= E) return y < C ? 'tl' : y > wr.height - C ? 'bl' : 'l';
  if (x >= wr.width - E) return y < C ? 'tr' : y > wr.height - C ? 'br' : 'r';
  return null;
}
function showSnap(mode) {
  const s = $('#snap');
  if (!mode) { s.style.display = 'none'; return; }
  const { W, H } = area(), [x, y, w, hh] = SNAPS[mode](W, H);
  Object.assign(s.style, { display: 'block', left: x + 4 + 'px', top: y + 4 + 'px', width: w - 8 + 'px', height: hh - 8 + 'px' });
}
function dragStart(e, w) {
  if (e.button !== 0 || document.body.classList.contains('mobile')) return;
  e.preventDefault();
  const sx = e.clientX, sy = e.clientY;
  const [gx, gy, gw, gh] = geom(w);
  if (w.mode === 'normal') Object.assign(w, { x: gx, y: gy, w: gw, h: gh });
  let moved = false, zone = null, ox = sx - gx, oy = sy - gy;
  document.body.classList.add('drag-on');
  const mv = ev => {
    if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
    if (!moved) {
      moved = true;
      w.loose = true;
      if (w.mode !== 'normal') { // tear off a snapped window, keeping the grab point
        const frac = ox / gw; w.mode = 'normal'; ox = Math.round(w.w * frac); oy = 12;
      }
    }
    const wr = $('#work').getBoundingClientRect();
    w.x = Math.round(ev.clientX - wr.left - ox); w.y = Math.round(ev.clientY - wr.top - oy);
    place(w);
    zone = snapZone(ev.clientX, ev.clientY); showSnap(zone);
  };
  const up = () => {
    removeEventListener('pointermove', mv); removeEventListener('pointerup', up);
    document.body.classList.remove('drag-on'); showSnap(null);
    if (zone) snapTo(w, zone); else if (moved) { rememberGeo(w); saveLayout(); }
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
}
function resizeStart(e, w, d) {
  if (e.button !== 0) return;
  e.preventDefault(); e.stopPropagation();
  focusWin(w);
  const [x0, y0, w0, h0] = geom(w);
  Object.assign(w, { x: x0, y: y0, w: w0, h: h0, mode: 'normal' });
  const sx = e.clientX, sy = e.clientY;
  document.body.classList.add('drag-on');
  const mv = ev => {
    const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (d.includes('e')) w.w = Math.max(260, w0 + dx);
    if (d.includes('s')) w.h = Math.max(120, h0 + dy);
    if (d.includes('w')) { const nw = Math.max(260, w0 - dx); w.x = x0 + w0 - nw; w.w = nw; }
    if (d.includes('n')) { const nh = Math.max(120, h0 - dy); w.y = Math.max(0, y0 + h0 - nh); w.h = y0 + h0 - w.y; }
    place(w);
  };
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); document.body.classList.remove('drag-on'); rememberGeo(w); saveLayout(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up);
}
function persistWindows() {
  S.L.windows = [...WM.wins.values()].sort((a, b) => a.z - b.z).map(w => ({
    kind: w.kind, desk: w.desk, url: w.kind === 'app' ? w.url : undefined, opts: w.opts,
    x: w.x, y: w.y, w: w.w, h: w.h, mode: w.mode, min: w.min, focus: WM.focus === w,
  }));
}

/* opening things */
function openApp(desk, { url, fresh } = {}) {
  closeLauncher();
  if (desk.startsWith('sys:')) return openSys(desk.slice(4));
  const d = S.byDesk[desk];
  if (d && d.zest !== 'live') { toast(`${desk} is ${d.zest === 'held' ? 'suspended' : 'not running'}`, 'bad'); return; }
  if (!fresh && !url) {
    const ex = [...WM.wins.values()].filter(w => w.kind === 'app' && w.desk === desk).sort((a, b) => b.z - a.z)[0];
    if (ex) { focusWin(ex); return ex; }
  }
  return openWin({ kind: 'app', desk, url });
}
function openSys(kind, opts) {
  closeLauncher();
  const ex = [...WM.wins.values()].find(w => w.kind === kind);
  if (ex) {
    if (opts) { ex.opts = opts; ex.onOpts && ex.onOpts(opts); }
    focusWin(ex); return ex;
  }
  return openWin({ kind, opts });
}
const inspect = desk => openSys('explorer', { desk, tab: 'overview' });
function touchRecent(key) { S.L.recent = [key, ...S.L.recent.filter(k => k !== key)].slice(0, 12); }

/* ================= taskbar ================= */
const isPinned = k => S.L.pinned.includes(k);
function togglePin(k) {
  S.L.pinned = isPinned(k) ? S.L.pinned.filter(x => x !== k) : [...S.L.pinned, k];
  renderTasks(); saveLayout();
}
let dragKey = null;
function renderTasks() {
  const box = $('#tasks'); if (!box) return;
  const groups = new Map();
  for (const k of S.L.pinned) if (appInfo(k)) groups.set(k, []);
  for (const w of [...WM.wins.values()].sort((a, b) => a.id < b.id ? -1 : 1)) {
    const k = appKey(w); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(w);
  }
  clear(box);
  for (const [k, ws] of groups) {
    const a = appInfo(k); if (!a) continue;
    const active = WM.focus && ws.includes(WM.focus) && !WM.focus.min;
    const b = h('button', {
      class: 'task' + (isPinned(k) ? ' pin' : '') + (ws.length ? ' run' : '') + (active ? ' active' : ''),
      title: a.title + (ws.length > 1 ? ` (${ws.length})` : ''), draggable: isPinned(k) ? 'true' : null,
      onclick: e => taskClick(k, ws, e.currentTarget),
      oncontextmenu: e => { e.preventDefault(); taskMenu(k, ws, e.clientX, e.clientY); },
      ondragstart: () => { dragKey = k; b.classList.add('drag'); },
      ondragend: () => { dragKey = null; b.classList.remove('drag'); },
      ondragover: e => { if (dragKey && dragKey !== k && isPinned(k)) e.preventDefault(); },
      ondrop: e => {
        e.preventDefault(); if (!dragKey) return;
        const p = S.L.pinned.filter(x => x !== dragKey); p.splice(p.indexOf(k), 0, dragKey);
        S.L.pinned = p; renderTasks(); saveLayout();
      },
    }, appIcon(k), h('span', { class: 'tt' }, a.title));
    box.append(b);
  }
}
function taskClick(k, ws, btn) {
  if (!ws.length) return openApp(k);
  if (ws.length === 1) {
    const w = ws[0];
    if (WM.focus === w && !w.min) minimize(w); else focusWin(w);
    return;
  }
  const r = btn.getBoundingClientRect();
  menu(r.left, r.top - 8 - (ws.length + 2) * 26, [
    ...ws.map(w => ({ label: (w.subEl.textContent || winTitle(w)) + (w.min ? ' (min)' : ''), on: () => focusWin(w) })),
    '-', { label: 'New window', icon: 'plus', on: () => openApp(k, { fresh: true }) },
  ]);
}
function taskMenu(k, ws, x, y) {
  const a = appInfo(k);
  menu(x, y - 10, [
    { head: a.title },
    { label: 'Open', on: () => openApp(k) },
    !a.sys ? { label: 'New window', icon: 'plus', on: () => openApp(k, { fresh: true }) } : null,
    !a.sys ? { label: 'Open in new tab', icon: 'pop', on: () => window.open(a.href, '_blank', 'noopener') } : null,
    !a.sys ? { label: 'Inspect', icon: 'info', on: () => inspect(k) } : null,
    { label: isPinned(k) ? 'Unpin from taskbar' : 'Pin to taskbar', icon: 'pin', on: () => togglePin(k) },
    ws.length ? '-' : null,
    ws.length ? { label: ws.length > 1 ? `Close ${ws.length} windows` : 'Close window', icon: 'x', danger: true, on: () => ws.forEach(closeWin) } : null,
  ]);
  const m = popEl; if (m) { const r = m.getBoundingClientRect(); m.style.top = Math.max(4, y - r.height - 6) + 'px'; }
}
function showDesktop() {
  const vis = [...WM.wins.values()].filter(w => !w.min);
  if (vis.length) { vis.forEach(w => { w.min = true; place(w); }); focusWin(null); }
  else [...WM.wins.values()].sort((a, b) => a.z - b.z).forEach(w => { w.min = false; place(w); focusWin(w); });
  saveLayout();
}

/* ================= header + tray ================= */
function renderAppName() {
  const el = $('#appname'); if (!el) return;
  el.textContent = WM.focus ? winTitle(WM.focus) : 'Desktop';
}
function logoMenu(btn) {
  const r = btn.getBoundingClientRect();
  menu(r.left, r.bottom + 2, [
    { head: S.vitals ? shortShip(S.vitals.ship) : 'vantage' },
    { label: 'About this ship', icon: 'info', on: () => openSys('monitor') },
    { label: 'Explorer', icon: 'layers', on: () => openSys('explorer') },
    { label: 'App Center', icon: 'store', on: () => openSys('center') },
    { label: 'System Monitor', icon: 'pulse', on: () => openSys('monitor') },
    { label: 'Settings', icon: 'gear', on: () => openSys('settings') },
    '-',
    { label: 'Open launcher', icon: 'grid', k: 'Ctrl K', on: openLauncher },
    { label: 'Show desktop', icon: 'home', on: showDesktop },
    { label: 'Close all windows', icon: 'x', on: () => [...WM.wins.values()].forEach(closeWin) },
    '-',
    { label: 'Reload Vantage', icon: 'refresh', on: () => location.reload() },
    { label: 'Log out', icon: 'power', danger: true, on: logout },
  ], btn);
}
function logout() {
  const f = h('form', { method: 'POST', action: '/~/logout' });
  document.body.append(f); f.submit();
}
function appMenu(btn) {
  const w = WM.focus, r = btn.getBoundingClientRect();
  if (!w) return menu(r.left, r.bottom + 2, [
    { label: 'Open launcher', icon: 'grid', on: openLauncher },
    { label: 'Add widget', icon: 'plus', on: () => widgetMenu(r.left, r.bottom + 2) },
    { label: 'Settings', icon: 'gear', on: () => openSys('settings') },
  ], btn);
  winMenu(w, r.left, r.bottom + 2);
}
function renderTray() {
  const t = $('#tray'); if (!t) return;
  const v = S.vitals, p = S.L.prefs;
  const blocked = v && v.desksBlocked;
  const netCls = NET.authLost ? 'bad' : !NET.ok ? 'bad' : NET.lat > 800 ? 'warn' : 'ok';
  clear(t,
    blocked ? h('button', { class: 'hb', title: `${blocked} desk(s) blocked on a kernel update`, onclick: () => openSys('center') }, icon('ota', 'warn'), h('span', { class: 'mono warn' }, blocked)) : null,
    h('button', { class: 'hb', id: 'netbtn', title: NET.authLost ? 'Session expired — log in again' : NET.ok ? `Ship reachable · ${NET.lat ?? '–'} ms` : 'Ship unreachable', onclick: e => netPanel(e.currentTarget) },
      h('span', { class: 'dot ' + netCls }), h('span', { class: 'mono dim' }, NET.authLost ? 'login' : NET.ok ? (NET.lat ?? '–') + 'ms' : 'offline')),
    h('button', { class: 'hb', id: 'bellbtn', title: 'Notifications', onclick: e => notifPanel(e.currentTarget) },
      icon('bell'), S.hark.n ? h('span', { class: 'badge' }, S.hark.n > 99 ? '99+' : S.hark.n) : null),
    h('button', { class: 'hb', id: 'ccbtn', title: 'Control centre', onclick: e => ccPanel(e.currentTarget) }, icon('sliders')),
    h('button', { class: 'hb', id: 'clkbtn', onclick: e => clockPanel(e.currentTarget) },
      S.L.clocks.slice(0, 2).map(c => h('span', { class: 'clk2', 'data-tz': c.tz, 'data-lbl': c.label }, '')),
      h('span', { class: 'clk', id: 'mainclk' }, '')));
  tickClocks();
  if (NET.authLost && !$('#authban')) $('#work').prepend(h('div', { class: 'banner', id: 'authban', style: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 8900 } },
    icon('power'), 'Your session expired.', h('a', { href: '/~/login?redirect=' + encodeURIComponent(BASE + '/') }, 'Log in again')));
  if (!NET.authLost && $('#authban')) $('#authban').remove();
}
function tickClocks() {
  const now = new Date(), p = S.L.prefs;
  const mc = $('#mainclk');
  if (mc) mc.textContent = now.toLocaleDateString(undefined, { weekday: 'short', day: '2-digit', month: 'short' }) + '  ' + fmtTime(now, undefined, p.seconds, p.h24);
  $$('.clk2').forEach(e => { const w = e.dataset.lbl.split(/\s+/); e.textContent = (w.length > 1 ? w.map(x => x[0]).join('') : w[0].slice(0, 3)).toUpperCase() + ' ' + fmtTime(now, e.dataset.tz, false, true); });
  $$('[data-tick]').forEach(e => { const tz = e.dataset.tick || undefined; e.textContent = fmtTime(now, tz, e.dataset.s === '1', p.h24); });
}
function netPanel(btn) {
  const v = S.vitals;
  const el = h('div', { class: 'pop', style: { width: '280px' } },
    h('div', { class: 'ph' }, h('span', { class: 'lbl grow' }, 'Connection'), h('span', { class: 'dot ' + (NET.ok ? 'ok' : 'bad') })),
    h('div', { class: 'pad' },
      kv(
        'Ship', h('span', null, v ? shortShip(v.ship) : '—'),
        'Sponsor', h('span', null, v ? v.sponsor : '—'),
        'Peers', h('span', null, v ? v.peers : '—'),
        'Latency', h('span', null, NET.lat != null ? NET.lat + ' ms' : '—'),
        'Session', h('span', { class: NET.authLost ? 'bad' : 'ok' }, NET.authLost ? 'expired' : 'valid')),
      spark(NET.hist, 260, 30)),
    h('div', { class: 'ph', style: { borderTop: '1px solid var(--line)', borderBottom: 0 } }, h('button', { class: 'btn', onclick: () => { closePop(); openSys('monitor'); } }, icon('pulse'), 'System Monitor')));
  popUnder(btn, el);
}
function yarnText(y) {
  return (y.con || []).map(c => typeof c === 'string' ? c : c.ship ? h('span', { class: 'ship' }, shortShip(c.ship)) : c.emph ? h('b', null, c.emph) : '');
}
function openYarn(y) {
  closePop();
  const desk = y.rope && y.rope.desk;
  const d = desk && S.byDesk[desk];
  const wer = y.wer || '';
  if (d && d.docket && d.docket.href) {
    const href = d.docket.href.replace(/\/$/, '');
    const url = wer.startsWith('/apps/') ? wer : href + (wer.startsWith('/') ? wer : '');
    openApp(desk, { url: url === href ? undefined : url });
  } else if (wer.startsWith('/')) window.open(wer, '_blank', 'noopener');
}
function yarnRow(y) {
  return h('div', { class: 'yarn', onclick: () => openYarn(y) },
    appIcon(y.rope && S.byDesk[y.rope.desk] ? y.rope.desk : 'sys:monitor', 'sm'),
    h('div', { class: 'grow' }, yarnText(y)),
    h('span', { class: 't' }, ago(y.time)));
}
function notifPanel(btn) {
  const el = h('div', { class: 'pop', id: 'notif' },
    h('div', { class: 'ph' }, h('span', { class: 'lbl grow' }, 'Notifications'), h('span', { class: 'badge z' }, S.hark.n),
      h('button', { class: 'btn', onclick: markRead, disabled: !S.hark.n }, 'Mark all read')),
    h('div', { class: 'plist' }, S.hark.yarns.length ? S.hark.yarns.slice(0, 80).map(yarnRow) : h('div', { class: 'empty' }, 'Nothing new')));
  popUnder(btn, el);
}
async function markRead() {
  try { await post('/hark/seen'); S.hark = { yarns: [], n: 0 }; emit('hark'); closePop(); setTimeout(loadHark, 1500); }
  catch { toast('Could not reach %hark', 'bad'); }
}
function ccPanel(btn) {
  const p = S.L.prefs;
  const tile = (ic, label, key) => h('div', { class: 'cct' + (p[key] ? ' on' : ''), onclick: () => { p[key] = !p[key]; applyPrefs(); saveLayout(); ccPanel(btn); } }, icon(ic), h('span', null, label));
  const el = h('div', { class: 'pop', id: 'cc' },
    tile('grid', 'Widgets', 'widgets'),
    tile('refresh', 'Seconds', 'seconds'),
    tile('pulse', '24-hour', 'h24'),
    tile('layers', 'Motion', 'motion'),

    h('div', { class: 'cct wide' }, h('span', { class: 'lbl', style: { width: '62px' } }, 'Accent'),
      ACCENTS.map(c => h('span', { class: 'sw' + (p.accent === c ? ' on' : ''), style: { background: c }, onclick: () => { p.accent = c; applyPrefs(); saveLayout(); ccPanel(btn); } })),
      h('input', { type: 'color', value: p.accent, title: 'Any colour', style: { width: '20px', height: '18px', border: 0, background: 'none', padding: 0, cursor: 'pointer' }, oninput: e => { p.accent = e.target.value; applyPrefs(); }, onchange: () => saveLayout() })),
    h('div', { class: 'cct wide' }, h('span', { class: 'lbl', style: { width: '62px' } }, 'Wall'),
      h('div', { class: 'seg grow' }, WALLS.map(wl => h('button', { class: p.wall === wl ? 'on' : '', onclick: () => { p.wall = wl; applyPrefs(); saveLayout(); ccPanel(btn); } }, wl)))),
    h('div', { class: 'cct', onclick: () => { closePop(); widgetMenu(innerWidth / 2 - 100, 80); } }, icon('plus'), 'Add widget'),
    h('div', { class: 'cct', onclick: () => { closePop(); openSys('settings'); } }, icon('gear'), 'Settings'));
  popUnder(btn, el);
}
function clockPanel(btn) {
  const now = new Date(), p = S.L.prefs;
  const el = h('div', { class: 'pop', style: { width: '270px' } },
    h('div', { class: 'pad' },
      h('div', { class: 'bigclk', 'data-tick': '', 'data-s': '1' }, fmtTime(now, undefined, true, p.h24)),
      h('div', { class: 'dim', style: { margin: '4px 0 10px' } }, now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })),
      S.L.clocks.map(c => h('div', { class: 'tzrow' }, h('span', { class: 'n' }, c.label), h('span', { class: 'o' }, tzOffset(c.tz)), h('span', { class: 't', 'data-tick': c.tz }, fmtTime(now, c.tz, false, p.h24))))),
    h('div', { class: 'ph', style: { borderTop: '1px solid var(--line)', borderBottom: 0 } }, h('button', { class: 'btn', onclick: () => { closePop(); openSys('settings', { sec: 'clocks' }); } }, icon('gear'), 'Edit clocks')));
  popUnder(btn, el);
}
/* the whole palette follows the accent: hairlines, tints, glow, muted text, wallpaper */
function hexRgb(hx) {
  let x = String(hx || '').replace('#', '');
  if (x.length === 3) x = x.split('').map(c => c + c).join('');
  const n = parseInt(x, 16);
  return isNaN(n) || x.length !== 6 ? [139, 233, 253] : [n >> 16 & 255, n >> 8 & 255, n & 255];
}
function rgbHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const hh = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hh * 60, s * 100, l * 100];
}
function applyTheme(accent) {
  const rgb = hexRgb(accent), [hu, sa] = rgbHsl(rgb), st = document.documentElement.style;
  const ss = Math.min(sa, 100) * 0.28; // greys carry a little of the accent's hue
  st.setProperty('--acc', `rgb(${rgb.join(',')})`);
  st.setProperty('--acc-rgb', rgb.join(', '));
  st.setProperty('--text2', `hsl(${hu} ${Math.max(10, ss * .8)}% 67%)`);
  st.setProperty('--dim', `hsl(${hu} ${Math.max(12, ss)}% 48%)`);
  st.setProperty('--faint', `hsl(${hu} ${Math.max(12, ss)}% 30%)`);
  const m = $('meta[name=theme-color]'); if (m) m.content = '#000000';
  WALL.color(rgb);
}
function applyPrefs() {
  const p = S.L.prefs, b = document.body;
  applyTheme(p.accent);
  WALLS.forEach(w => b.classList.remove('wall-' + w));
  const wall = WALLS.includes(p.wall) ? p.wall : 'isoline';
  b.classList.add('wall-' + wall);
  WALL.run(wall === 'isoline' && !FRAMED, p.motion !== false);
  $('#widgets').style.display = p.widgets ? '' : 'none';
  renderTray();
}

/* ================= sparkline ================= */
function spark(vals, w = 120, hh = 24, color) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${hh}`); svg.setAttribute('preserveAspectRatio', 'none');
  if (!vals || vals.length < 2) return svg;
  const mn = Math.min(...vals), mx = Math.max(...vals), rg = mx - mn || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${(hh - 2 - (v - mn) / rg * (hh - 4)).toFixed(1)}`).join(' ');
  const pl = document.createElementNS(ns, 'polyline');
  pl.setAttribute('points', pts); pl.setAttribute('fill', 'none'); pl.setAttribute('stroke', color || 'var(--acc)'); pl.setAttribute('stroke-width', '1.2');
  pl.setAttribute('vector-effect', 'non-scaling-stroke');
  svg.append(pl);
  return svg;
}

/* ================= launcher ================= */
let LAUNCH = null;
function launchItems() {
  const sys = Object.keys(SYS).map(k => appInfo('sys:' + k));
  const apps = S.desks.filter(launchable).map(d => appInfo(d.desk));
  const off = S.desks.filter(d => d.docket && d.zest !== 'live').map(d => appInfo(d.desk));
  return { sys, apps, off };
}
function openLauncher() {
  if (LAUNCH) return closeLauncher();
  closePop();
  const inp = h('input', { placeholder: 'Search apps, desks, or ~ship to browse its apps', spellcheck: 'false', autocomplete: 'off' });
  const body = h('div', { class: 'lb' });
  const scrim = h('div', { id: 'scrim', onclick: closeLauncher });
  const el = h('div', { id: 'launch' }, h('div', { class: 'q' }, icon('search'), inp, h('span', { class: 'lbl' }, S.desks.filter(launchable).length + ' apps')), body);
  $('#work').append(scrim, el);
  $('#start').classList.add('on');
  LAUNCH = { el, scrim, inp, body, sel: 0, flat: [] };
  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    const { sys, apps, off } = launchItems();
    const match = a => !q || a.title.toLowerCase().includes(q) || (a.desk || a.sys).includes(q);
    const tile = a => {
      const t = h('button', {
        class: 'lt' + (a.d && !a.live ? ' off' : ''), title: a.title,
        onclick: () => openApp(a.key),
        oncontextmenu: e => { e.preventDefault(); tileMenu(a, e.clientX, e.clientY); },
      }, appIcon(a.key, 'big'), h('span', { class: 'n' }, a.title), a.desk ? h('span', { class: 'd' }, '%' + a.desk) : null);
      LAUNCH.flat.push({ el: t, go: () => openApp(a.key) });
      return t;
    };
    LAUNCH.flat = [];
    clear(body);
    const ship = q.match(/^~[a-z-]{3,}$/);
    if (ship) {
      const go = () => { closeLauncher(); openSys('center', { tab: 'get', ship: q }); };
      const r = h('button', { class: 'lrow', onclick: go }, icon('store'), h('span', null, 'Browse apps published by ', h('b', { class: 'mono' }, q)));
      LAUNCH.flat.push({ el: r, go }); body.append(r);
    }
    if (!q && S.L.recent.length) {
      const rec = S.L.recent.map(appInfo).filter(a => a && (a.sys || launchable(a.d))).slice(0, 8);
      if (rec.length) body.append(h('div', { class: 'lsec lbl' }, 'Recent'), h('div', { class: 'lgrid' }, rec.map(tile)));
    }
    const A = apps.filter(match), Y = sys.filter(match), O = off.filter(match);
    if (A.length) body.append(h('div', { class: 'lsec lbl' }, 'Apps'), h('div', { class: 'lgrid' }, A.map(tile)));
    if (Y.length) body.append(h('div', { class: 'lsec lbl' }, 'System'), h('div', { class: 'lgrid' }, Y.map(tile)));
    if (O.length) body.append(h('div', { class: 'lsec lbl' }, 'Suspended'), h('div', { class: 'lgrid' }, O.map(a => {
      const t = tile(a); t.onclick = () => inspect(a.desk); return t;
    })));
    if (!body.children.length) body.append(h('div', { class: 'empty' }, 'No matches'));
    LAUNCH.sel = clamp(LAUNCH.sel, 0, LAUNCH.flat.length - 1);
    LAUNCH.flat.forEach((f, i) => f.el.classList.toggle('sel', i === LAUNCH.sel && !!q));
  };
  LAUNCH.draw = draw;
  inp.addEventListener('input', () => { LAUNCH.sel = 0; draw(); });
  inp.addEventListener('keydown', e => {
    const f = LAUNCH.flat; if (!f.length) return;
    const cols = Math.max(1, Math.floor(body.clientWidth / 100));
    const mv = d => { e.preventDefault(); LAUNCH.sel = clamp(LAUNCH.sel + d, 0, f.length - 1); f.forEach((x, i) => x.el.classList.toggle('sel', i === LAUNCH.sel)); f[LAUNCH.sel].el.scrollIntoView({ block: 'nearest' }); };
    if (e.key === 'ArrowRight') mv(1); else if (e.key === 'ArrowLeft') mv(-1);
    else if (e.key === 'ArrowDown') mv(cols); else if (e.key === 'ArrowUp') mv(-cols);
    else if (e.key === 'Enter') { e.preventDefault(); f[LAUNCH.sel].go(); }
  });
  draw();
  setTimeout(() => inp.focus());
}
function closeLauncher() {
  if (!LAUNCH) return;
  LAUNCH.el.remove(); LAUNCH.scrim.remove(); LAUNCH = null;
  const s = $('#start'); if (s) s.classList.remove('on');
}
function tileMenu(a, x, y) {
  menu(x, y, [
    { head: a.title },
    { label: 'Open', on: () => openApp(a.key) },
    a.desk ? { label: 'New window', icon: 'plus', on: () => openApp(a.key, { fresh: true }) } : null,
    a.desk ? { label: 'Open in new tab', icon: 'pop', on: () => window.open(a.href, '_blank', 'noopener') } : null,
    a.desk ? { label: 'Inspect', icon: 'info', on: () => { closeLauncher(); inspect(a.desk); } } : null,
    { label: isPinned(a.key) ? 'Unpin from taskbar' : 'Pin to taskbar', icon: 'pin', on: () => { togglePin(a.key); LAUNCH && LAUNCH.draw(); } },
  ]);
}
function globalKeys(e) {
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); openLauncher(); return; }
  if (e.key === 'Escape') { if (popEl) closePop(); else if (LAUNCH) closeLauncher(); return; }
  if (e.altKey && e.shiftKey && WM.focus) {
    const w = WM.focus, m = { arrowleft: 'l', arrowright: 'r', arrowup: 'max', arrowdown: 'normal' }[k];
    if (m) { e.preventDefault(); snapTo(w, m); }
    if (k === 'w') { e.preventDefault(); closeWin(w); }
    if (k === 'm') { e.preventDefault(); minimize(w); }
  }
}
addEventListener('keydown', globalKeys, true);

/* ================= widgets ================= */
const WX = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Showers', 81: 'Showers', 82: 'Violent showers', 85: 'Snow showers', 86: 'Snow showers', 95: 'Thunderstorm', 96: 'Thunder + hail', 99: 'Thunder + hail' };
const WXG = c => c === 0 ? '☀' : c <= 2 ? '⛅' : c === 3 ? '☁' : c <= 48 ? '≋' : c <= 67 || (c >= 80 && c <= 82) ? '☂' : c <= 86 ? '❄' : '⚡';
const WIDGETS = {
  clock: {
    title: 'Clocks', w: 280,
    render(b) {
      const now = new Date(), p = S.L.prefs;
      add(b,
        h('div', { class: 'row', style: { alignItems: 'baseline', marginBottom: '6px' } },
          h('span', { class: 'bigclk', 'data-tick': '', 'data-s': p.seconds ? '1' : '0' }, fmtTime(now, undefined, p.seconds, p.h24)),
          h('span', { class: 'grow' }), h('span', { class: 'dim mono' }, now.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: '2-digit' }))),
        S.L.clocks.map(c => h('div', { class: 'tzrow' }, h('span', { class: 'n' }, c.label), h('span', { class: 'o' }, tzOffset(c.tz)), h('span', { class: 't', 'data-tick': c.tz }, fmtTime(now, c.tz, false, p.h24)))));
    },
    menu: () => [{ label: 'Edit clocks', icon: 'gear', on: () => openSys('settings', { sec: 'clocks' }) }],
  },
  vitals: {
    title: 'Ship', w: 280, on: ['vitals', 'desks'],
    render(b) {
      const v = S.vitals;
      if (!v) return add(b, h('div', { class: 'empty' }, 'Loading'));
      add(b, kv(
        'Ship', h('span', { title: v.ship }, shortShip(v.ship)),
        'Class', h('span', null, v.class),
        'Sponsor', h('span', null, v.sponsor),
        'Life / rift', h('span', null, v.life + ' / ' + v.rift),
        'Kernel', h('span', null, v.kernel.join(', ')),
        'Peers', h('span', null, v.peers.toLocaleString()),
        'Desks', h('span', null, v.desksLive + ' / ' + v.desks + (v.desksBlocked ? ` · ${v.desksBlocked} blocked` : '')),
        'Agents', h('span', null, v.agentsLive + ' / ' + v.agents),
        'Latency', h('span', { class: NET.ok ? '' : 'bad' }, NET.ok ? (NET.lat ?? '–') + ' ms' : 'offline')),
        spark(NET.hist, 260, 22));
    },
    menu: () => [{ label: 'System Monitor', icon: 'pulse', on: () => openSys('monitor') }],
  },
  notifs: {
    title: 'Notifications', w: 250, on: ['hark', 'desks'],
    render(b) {
      const ys = S.hark.yarns.slice(0, 6);
      add(b, ys.length ? h('div', { class: 'wlist' }, ys.map(yarnRow)) : h('div', { class: 'empty', style: { padding: '12px' } }, 'Nothing new'));
    },
    menu: () => [{ label: 'Mark all read', on: markRead }],
  },
  crypto: {
    title: 'Markets', w: 250, on: ['crypto'],
    render(b) {
      const c = S.crypto;
      if (!c) return add(b, h('div', { class: 'empty', style: { padding: '12px' } }, 'Loading'));
      add(b, c.map(x => h('div', { class: 'px' },
        h('span', { class: 'sym' }, x.symbol.toUpperCase()), h('span', { class: 'v' }, fmtUsd(x.current_price)),
        h('span', { class: 'c ' + (x.price_change_percentage_24h >= 0 ? 'ok' : 'bad') }, (x.price_change_percentage_24h >= 0 ? '+' : '') + (x.price_change_percentage_24h || 0).toFixed(2) + '%'),
        spark(x.sparkline_in_7d && x.sparkline_in_7d.price.filter((_, i) => i % 2 === 0), 230, 26, x.price_change_percentage_24h >= 0 ? 'var(--ok)' : 'var(--bad)'))),
        h('div', { class: 'faint mono', style: { fontSize: '9px', marginTop: '2px' } }, '7d · coingecko'));
    },
  },
  weather: {
    title: 'Weather', w: 250, on: ['weather'],
    render(b) {
      const wx = S.weather, loc = S.L.weather;
      if (!wx || !wx.current) return add(b, h('div', { class: 'empty', style: { padding: '12px' } }, wx === false ? 'Unavailable' : 'Loading'));
      const u = S.L.prefs.units === 'c' ? '°C' : '°F', cu = wx.current, dl = wx.daily;
      add(b,
        h('div', { class: 'wx-now' },
          h('span', { style: { fontSize: '30px' } }, WXG(cu.weather_code)),
          h('span', { class: 'wx-t' }, Math.round(cu.temperature_2m) + '°'),
          h('div', { class: 'grow' }, h('div', null, WX[cu.weather_code] || '—'), h('div', { class: 'dim mono', style: { fontSize: '10px' } }, `feels ${Math.round(cu.apparent_temperature)}${u} · ${Math.round(cu.wind_speed_10m)} ${u === '°C' ? 'km/h' : 'mph'} · ${cu.relative_humidity_2m}%`))),
        h('div', { class: 'wx-days' }, dl.time.slice(0, 5).map((t, i) => h('div', null,
          h('div', { class: 'lbl' }, new Date(t + 'T12:00').toLocaleDateString(undefined, { weekday: 'short' })),
          h('div', { style: { fontSize: '15px' } }, WXG(dl.weather_code[i])),
          h('div', { class: 'mono', style: { fontSize: '10px' } }, Math.round(dl.temperature_2m_max[i]) + '/' + Math.round(dl.temperature_2m_min[i]))))),
        h('div', { class: 'faint mono', style: { fontSize: '9px', marginTop: '4px' } }, loc.name + ' · open-meteo'));
    },
    menu: () => [{ label: 'Change location', icon: 'gear', on: () => openSys('settings', { sec: 'weather' }) }],
  },
  notes: {
    title: 'Note', w: 280,
    render(b, wd) {
      const ta = h('textarea', { class: 'note', placeholder: 'Write something…', spellcheck: 'false' });
      ta.value = S.L.notes[wd.id] || '';
      ta.addEventListener('input', () => { S.L.notes[wd.id] = ta.value; saveLayout(); });
      ta.addEventListener('pointerup', () => { wd.h = ta.offsetHeight; saveLayout(); });
      if (wd.h) ta.style.height = wd.h + 'px';
      add(b, ta);
    },
  },
};
function widgetEl(wd, mobile) {
  const T = WIDGETS[wd.type]; if (!T) return null;
  const bd = h('div', { class: 'wbd' });
  const hd = h('div', { class: 'wh' }, h('span', { class: 'lbl' }, wd.title || T.title),
    h('button', { class: 'wb', title: 'Widget menu', onclick: e => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); menu(r.left, r.bottom, [...(T.menu ? T.menu() : []), { label: 'Remove widget', icon: 'x', danger: true, on: () => removeWidget(wd) }]); } }, icon('dots')));
  const el = h('div', { class: 'wdg', 'data-w': wd.id, style: { width: T.w + 'px' } }, hd, bd);
  const draw = () => { if (wd.type === 'notes' && bd.firstChild) return; bd.replaceChildren(); T.render(bd, wd); };
  draw();
  el._off = (T.on || []).map(ev => on(ev, draw));
  if (!mobile) {
    el.style.left = wd.x + 'px'; el.style.top = wd.y + 'px';
    hd.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('.wb')) return;
      e.preventDefault();
      const sx = e.clientX - wd.x, sy = e.clientY - wd.y;
      document.body.classList.add('drag-on');
      const mv = ev => {
        const { W, H } = area();
        wd.x = clamp(Math.round((ev.clientX - sx) / 8) * 8, 0, W - 80); wd.y = clamp(Math.round((ev.clientY - sy) / 8) * 8, 0, H - 30);
        el.style.left = wd.x + 'px'; el.style.top = wd.y + 'px';
      };
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); document.body.classList.remove('drag-on'); saveLayout(); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    });
  }
  return el;
}
function renderWidgets() {
  const box = $('#widgets');
  $$('.wdg', box).forEach(e => (e._off || []).forEach(f => f()));
  clear(box, S.L.widgets.map(wd => widgetEl(wd)));
  needData();
}
function addWidget(type) {
  const { W } = area();
  S.L.widgets.push({ id: rid(), type, x: Math.round(W / 2 - 140), y: 60 });
  S.L.prefs.widgets = true; applyPrefs();
  renderWidgets(); saveLayout();
}
function removeWidget(wd) {
  S.L.widgets = S.L.widgets.filter(x => x !== wd);
  if (wd.type === 'notes') delete S.L.notes[wd.id];
  renderWidgets(); saveLayout();
}
function widgetMenu(x, y) {
  menu(x, y, [{ head: 'Add widget' }, ...Object.entries(WIDGETS).map(([k, T]) => ({ label: T.title, icon: 'plus', on: () => addWidget(k) }))]);
}
/* external data, fetched only while some widget shows it */
const hasW = t => S.L.widgets.some(w => w.type === t);
let lastCrypto = 0, lastWx = 0;
async function loadCrypto(force) {
  if (!hasW('crypto') || (!force && Date.now() - lastCrypto < 110e3)) return;
  lastCrypto = Date.now();
  try {
    const r = await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum&sparkline=true&price_change_percentage=24h');
    if (r.ok) { S.crypto = await r.json(); emit('crypto'); }
  } catch { }
}
async function loadWeather(force) {
  if (!hasW('weather') || (!force && Date.now() - lastWx < 15 * 60e3)) return;
  lastWx = Date.now();
  const L = S.L.weather, f = S.L.prefs.units !== 'c';
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${L.lat}&longitude=${L.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=5${f ? '&temperature_unit=fahrenheit&wind_speed_unit=mph' : ''}`;
    const r = await fetch(u);
    S.weather = r.ok ? await r.json() : false;
  } catch { S.weather = false; }
  emit('weather');
}
function needData() { loadCrypto(); loadWeather(); }

/* desktop context menu */
function deskMenu(e) {
  if (e.target.closest('.wdg, .win')) return;
  e.preventDefault();
  menu(e.clientX, e.clientY, [
    { label: 'Open launcher', icon: 'grid', k: 'Ctrl K', on: openLauncher },
    { label: 'Add widget…', icon: 'plus', on: () => widgetMenu(e.clientX, e.clientY) },
    { label: 'Show desktop', icon: 'home', on: showDesktop },
    '-',
    { head: 'Wallpaper' },
    ...WALLS.map(w => ({ label: w[0].toUpperCase() + w.slice(1), on: () => { S.L.prefs.wall = w; applyPrefs(); saveLayout(); } })),
    '-',
    { label: 'Settings', icon: 'gear', on: () => openSys('settings') },
  ]);
}

/* ================= native views ================= */
const VIEWS = {};
const kv = (...xs) => h('div', { class: 'kv' }, xs.map(x => x instanceof Node ? x : h('span', null, x)));
const kvf = (k, v) => h('div', { class: 'f' }, h('span', null, k), h('span', null, v == null || v === '' ? h('span', { class: 'faint' }, '—') : v));
const zestChip = d => {
  if (!d) return null;
  if (d.blocked) return h('span', { class: 'chip warn' }, 'blocked');
  if (d.paused) return h('span', { class: 'chip warn' }, 'paused');
  return d.zest === 'live' ? h('span', { class: 'chip ok' }, 'running') : d.zest === 'held' ? h('span', { class: 'chip' }, 'suspended') : h('span', { class: 'chip bad' }, d.zest);
};
const srcText = d => d.sync ? d.sync.ship + '/' + d.sync.desk : d.paused ? 'paused' : 'local';
const copyBtn = text => h('button', { class: 'btn ib', title: 'Copy', onclick: () => { navigator.clipboard.writeText(text).then(() => toast('Copied', 'ok')); } }, icon('copy'));
async function kiln(act, desk) {
  const verbs = { suspend: 'Suspend', revive: 'Revive', uninstall: 'Uninstall', pause: 'Pause updates for', resume: 'Resume updates for' };
  if ((act === 'uninstall' || act === 'suspend') && !await confirmAct(`${verbs[act]} %${desk}?${act === 'uninstall' ? ' Its agents and their state will be removed.' : ''}`)) return;
  try { await post(`/kiln/${act}/${desk}`); toast(`${verbs[act]} %${desk}: sent`, 'ok'); }
  catch (e) { toast(`${verbs[act]} %${desk} failed (${e.message})`, 'bad'); }
  [800, 3000, 8000].forEach(t => setTimeout(loadDesks, t));
}
function deskActions(d, { compact } = {}) {
  const a = appInfo(d.desk), prot = d.desk === 'base' || d.desk === 'vantage';
  return [
    a && launchable(d) ? h('button', { class: 'btn pri', onclick: () => openApp(d.desk) }, 'Open') : null,
    a && launchable(d) && !compact ? h('button', { class: 'btn', onclick: () => window.open(a.href, '_blank', 'noopener') }, icon('pop'), 'Tab') : null,
    a && a.href && !compact ? h('button', { class: 'btn', onclick: () => togglePin(d.desk) }, icon('pin'), isPinned(d.desk) ? 'Unpin' : 'Pin') : null,
    d.zest === 'live' ? h('button', { class: 'btn', disabled: prot, onclick: () => kiln('suspend', d.desk) }, 'Suspend') : h('button', { class: 'btn', onclick: () => kiln('revive', d.desk) }, 'Revive'),
    d.sync ? h('button', { class: 'btn', onclick: () => kiln('pause', d.desk), title: 'Stop taking updates from ' + srcText(d) }, 'Pause OTA') : d.paused ? h('button', { class: 'btn', onclick: () => kiln('resume', d.desk) }, 'Resume OTA') : null,
    h('button', { class: 'btn danger', disabled: prot, onclick: () => kiln('uninstall', d.desk) }, 'Uninstall'),
  ];
}

/* ---- explorer: hawk-style app/desk inspector ---- */
VIEWS.explorer = (root, w) => {
  const st = { desk: (w.opts && w.opts.desk) || 'vantage', tab: (w.opts && w.opts.tab) || 'overview', q: '', file: null, rev: null, diffRev: null };
  const cache = {};
  const q = h('input', { class: 'inp', placeholder: 'Filter desks', oninput: () => { st.q = q.value.toLowerCase(); drawList(); } });
  const list = h('div', { class: 'slist' });
  const main = h('div', { class: 'main' });
  root.append(h('div', { class: 'pane' }, h('div', { class: 'split' }, h('div', { class: 'side' }, q, list), main)));
  const drawList = () => {
    clear(list, S.desks.filter(d => !st.q || d.desk.includes(st.q) || ((d.docket && d.docket.title) || '').toLowerCase().includes(st.q)).map(d =>
      h('div', { class: 'si' + (d.desk === st.desk ? ' on' : ''), onclick: () => { st.desk = d.desk; st.file = null; st.rev = null; st.diffRev = null; drawList(); drawMain(); } },
        appIcon(d.desk, 'sm'), h('span', { class: 'n' }, (d.docket && d.docket.title) || d.desk),
        h('span', { class: 'dot ' + (d.blocked ? 'warn' : d.zest === 'live' ? 'ok' : '') }))));
  };
  const get = async (key, path) => {
    if (cache[key] && Date.now() - cache[key].t < 20e3) return cache[key].v;
    const v = await api(path); cache[key] = { v, t: Date.now() }; return v;
  };
  const tabs = ['overview', 'agents', 'access', 'files', 'history'];
  let drawId = 0;
  const drawMain = async () => {
    const my = ++drawId;
    const d0 = S.byDesk[st.desk];
    clear(main, h('div', { class: 'empty' }, 'Loading %' + st.desk));
    let d;
    try { d = await get('d:' + st.desk, '/desk/' + st.desk); } catch { if (my === drawId) clear(main, h('div', { class: 'empty' }, 'Could not read %' + st.desk)); return; }
    if (my !== drawId) return;
    if (!d.here) return clear(main, h('div', { class: 'empty' }, '%' + st.desk + ' is not on this ship'));
    const k = d.docket || {};
    const body = h('div', { class: 'scroll' });
    clear(main,
      h('div', { class: 'dhead' }, appIcon(d.desk, 'lg'),
        h('div', { class: 'grow' },
          h('div', { class: 'row' }, h('h2', null, k.title || d.desk), h('span', { class: 'mono dim' }, '%' + d.desk), k.version ? h('span', { class: 'chip' }, 'v' + k.version) : null, zestChip(d0 || d)),
          k.info ? h('div', { class: 'info' }, k.info) : null,
          h('div', { class: 'acts' }, deskActions(d0 || d)))),
      h('div', { class: 'tabs' }, tabs.map(t => h('button', { class: 'tab' + (st.tab === t ? ' on' : ''), onclick: () => { st.tab = t; drawMain(); } }, t,
        t === 'agents' ? h('span', { class: 'badge z' }, d.agents.length) : t === 'files' ? h('span', { class: 'badge z' }, d.files) : t === 'history' ? h('span', { class: 'badge z' }, d.rev) : null))),
      body);
    TABS[st.tab](body, d, k, my);
  };
  const TABS = {
    overview(b, d, k) {
      add(b, h('div', { class: 'pad grid2' },
        h('div', null,
          kvf('Desk', h('span', { class: 'mono' }, '%' + d.desk)),
          kvf('Version', k.version),
          kvf('Status', zestChip(S.byDesk[d.desk] || d)),
          kvf('Source', d.sync ? h('span', { class: 'mono' }, d.sync.ship + '/%' + d.sync.desk) : d.paused ? h('span', { class: 'mono warn' }, 'paused · was ' + d.paused.ship + '/%' + d.paused.desk) : h('span', { class: 'dim' }, 'local — not synced from a publisher')),
          kvf('Updates', d.sync ? (d.blocked.length ? h('span', { class: 'warn' }, 'blocked on ' + d.blocked.join(', ')) : h('span', { class: 'ok' }, 'over the air')) : 'none'),
          kvf('Kernel', h('span', { class: 'mono' }, d.kelvins.join(', ') || '—')),
          kvf('Website', k.website ? h('a', { href: k.website, target: '_blank', rel: 'noopener' }, k.website) : null),
          kvf('License', k.license)),
        h('div', null,
          kvf('Hash', h('span', { class: 'row' }, h('span', { class: 'mono ell grow', title: d.hash }, d.hash), copyBtn(d.hash))),
          kvf('Revision', h('span', { class: 'mono' }, d.rev)),
          kvf('Updated', fmtDate(d.updated)),
          kvf('Files', h('span', { class: 'mono' }, d.files + ' · ' + bytes(d.bytes))),
          kvf('Opens at', k.href ? h('span', { class: 'mono' }, k.href) : null),
          kvf('Served by', k.glob ? h('span', { class: 'mono' }, 'glob ' + shortHash(k.glob.hash) + ' via ' + k.glob.location) : k.chad === 'site' ? 'agent (site)' : k.chad),
          kvf('Docket', k.chad ? h('span', { class: 'mono' }, k.chad) : h('span', { class: 'dim' }, 'no docket — not an app')))));
    },
    agents(b, d) {
      add(b, d.agents.length ? h('table', { class: 't' },
        h('thead', null, h('tr', null, h('th', null, 'Agent'), h('th', null, 'State'), h('th', null, 'Serves'))),
        h('tbody', null, d.agents.map(a => h('tr', null,
          h('td', { class: 'mono' }, '%' + a.name),
          h('td', null, a.live ? h('span', { class: 'chip ok' }, 'running') : h('span', { class: 'chip' }, 'stopped')),
          h('td', { class: 'mono dim' }, d.bindings.filter(x => x.agent === a.name).map(x => x.path).join('  ') || '—'))))) : h('div', { class: 'empty' }, 'No agents in desk.bill'));
    },
    access(b, d, k) {
      const our = S.vitals && S.vitals.ship;
      add(b, h('div', { class: 'pad' },
        h('div', { class: 'lbl sec' }, 'Network · served urls'),
        d.bindings.length ? h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Path'), h('th', null, 'Agent'), h('th', null, 'Host'))),
          h('tbody', null, d.bindings.map(x => h('tr', null, h('td', { class: 'mono' }, h('a', { href: x.path, target: '_blank', rel: 'noopener' }, x.path)), h('td', { class: 'mono' }, '%' + x.agent), h('td', { class: 'mono dim' }, x.site || 'this ship'))))) : h('div', { class: 'dim' }, 'Binds no urls in eyre.'),
        h('div', { class: 'lbl sec' }, 'Code · who can change it'),
        kvf('Publisher', d.sync ? h('span', { class: 'mono' }, d.sync.ship + (d.sync.ship === our ? ' (you)' : '')) : h('span', null, 'you (local desk)')),
        kvf('OTA', d.sync ? 'new revisions from the publisher install automatically' : 'none — changes only by commit on this ship'),
        h('div', { class: 'lbl sec' }, 'Runtime'),
        kvf('Agents', d.agents.map(a => '%' + a.name).join(', ') || '—'),
        kvf('Same origin', k.href ? 'yes — like every Urbit app, it runs with your session and can call any agent on your ship' : '—'),
        kvf('Kernel', d.kelvins.join(', ') + (d.blocked.length ? ' · blocked: ' + d.blocked.join(', ') : ''))));
    },
    async files(b, d, k, my) {
      const split = h('div', { class: 'split', style: { height: '100%' } });
      const side = h('div', { class: 'side', style: { width: '240px' } });
      const view = h('div', { class: 'main' });
      b.style.overflow = 'hidden';
      add(b, split); add(split, side, view);
      const revSel = h('select', { class: 'inp', style: { margin: '6px' }, onchange: () => { st.rev = revSel.value ? +revSel.value : null; st.file = null; drawMain(); } },
        h('option', { value: '' }, 'rev ' + d.rev + ' (current)'));
      add(side, revSel);
      try {
        const hist = await get('h:' + d.desk, '/history/' + d.desk);
        hist.revs.slice(1).forEach(r => revSel.append(h('option', { value: r.rev, selected: st.rev === r.rev }, 'rev ' + r.rev + ' · ' + new Date(r.date * 1000).toLocaleDateString())));
      } catch { }
      let paths;
      try { paths = await get('t:' + d.desk + ':' + st.rev, '/tree/' + d.desk + (st.rev ? '?rev=' + st.rev : '')); } catch { return add(view, h('div', { class: 'empty' }, 'Could not list files')); }
      if (my !== drawId) return;
      const open = st.open || (st.open = new Set(['app', 'desk', 'web']));
      const tree = h('div', { class: 'tree slist' });
      const walk = (n, depth, pre) => {
        const ks = Object.keys(n).sort((a, b) => (typeof n[a] === 'string') - (typeof n[b] === 'string') || a.localeCompare(b));
        for (const key of ks) {
          const v = n[key], ind = { paddingLeft: 8 + depth * 12 + 'px' };
          if (typeof v === 'string') {
            const label = key.replace('\0', '');
            tree.append(h('div', { class: 'tn' + (st.file === v ? ' on' : ''), style: ind, title: v, onclick: e => { st.file = v; showFile(); $$('.tn.on', tree).forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); } }, icon('file'), label));
          } else {
            const id = pre + key, isOpen = open.has(id);
            tree.append(h('div', { class: 'tn dir', style: ind, onclick: () => { isOpen ? open.delete(id) : open.add(id); redraw(); } }, icon(isOpen ? 'chevd' : 'chev'), key));
            if (isOpen) walk(v, depth + 1, id + '/');
          }
        }
      };
      // clay path /a/b/c/hoon → dirs a, b and file c.hoon
      const t2 = {};
      for (const p of paths) {
        const seg = p.split('/').filter(Boolean);
        if (seg.length === 1) { t2['\0' + seg[0]] = p; continue; }
        const dirs = seg.slice(0, -2); let n = t2;
        for (const s of dirs) n = n[s] = (typeof n[s] === 'object' ? n[s] : {});
        n['\0' + seg.slice(-2).join('.')] = p;
      }
      const redraw = () => { tree.replaceChildren(); walk(t2, 0, ''); };
      redraw(); add(side, tree);
      const showFile = async () => {
        if (!st.file) return clear(view, h('div', { class: 'empty' }, paths.length + ' files · pick one'));
        const fp = st.file, img = /\/(png|jpe?g|gif|webp|svg|ico)$/.test(fp);
        const rawUrl = API + '/raw/' + d.desk + fp + (st.rev ? '?rev=' + st.rev : '');
        clear(view, h('div', { class: 'empty' }, 'Loading'));
        if (img) return clear(view, h('div', { class: 'fhead' }, h('span', { class: 'mono grow' }, fp), h('a', { class: 'btn', href: rawUrl, target: '_blank' }, icon('pop'), 'Raw')),
          h('div', { class: 'scroll', style: { display: 'grid', placeItems: 'center', background: 'repeating-conic-gradient(#111 0 25%, #161616 0 50%) 0 0/16px 16px' } }, h('img', { src: rawUrl, style: { maxWidth: '90%', maxHeight: '90%' } })));
        let f;
        try { f = await api('/file/' + d.desk + fp + (st.rev ? '?rev=' + st.rev : '')); } catch { return clear(view, h('div', { class: 'empty' }, 'Could not read file')); }
        if (st.file !== fp) return;
        const head = h('div', { class: 'fhead' }, h('span', { class: 'mono grow ell', title: fp }, fp + (st.rev ? '  @ rev ' + st.rev : '')), h('span', { class: 'mono dim' }, bytes(f.bytes)),
          f.text != null ? copyBtn(f.text) : null);
        if (f.binary) return clear(view, head, h('div', { class: 'empty' }, 'Binary · ' + bytes(f.bytes)));
        clear(view, head, h('div', { class: 'scroll' }, codeBlock(f.text, fp)));
      };
      showFile();
    },
    async history(b, d, k, my) {
      let hist;
      try { hist = await get('h:' + d.desk, '/history/' + d.desk); } catch { return add(b, h('div', { class: 'empty' }, 'Could not read history')); }
      if (my !== drawId) return;
      const split = h('div', { class: 'split', style: { height: '100%' } });
      const left = h('div', { class: 'scroll', style: { flex: '0 0 360px', borderRight: '1px solid var(--line)' } });
      const right = h('div', { class: 'scroll' });
      b.style.overflow = 'hidden';
      add(b, split); add(split, left, right);
      const drawRevs = () => clear(left, h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Rev'), h('th', null, 'Date'), h('th', null, 'Hash'))),
        h('tbody', null, hist.revs.map(r => h('tr', { class: st.diffRev === r.rev ? 'on' : '', style: { cursor: 'pointer' }, onclick: () => { st.diffRev = r.rev; drawRevs(); drawDiff(); } },
          h('td', { class: 'mono' }, r.rev), h('td', { class: 'mono dim' }, fmtDate(r.date)), h('td', { class: 'mono faint', title: r.hash }, shortHash(r.hash)))))),
        hist.rev > hist.revs.length ? h('div', { class: 'empty' }, 'older revisions not shown') : null);
      const drawDiff = async () => {
        if (!st.diffRev) return clear(right, h('div', { class: 'empty' }, hist.rev + ' revisions · pick one to see what changed'));
        clear(right, h('div', { class: 'empty' }, 'Comparing'));
        const n = st.diffRev;
        let df; try { df = await get('df:' + d.desk + ':' + n, `/diff/${d.desk}/${n}`); } catch { return clear(right, h('div', { class: 'empty' }, 'Could not diff')); }
        if (st.diffRev !== n) return;
        const fl = (cls, sign, arr, rev) => arr.map(p => h('div', { class: 'tn', onclick: () => { st.tab = 'files'; st.rev = rev === hist.rev ? null : rev; st.file = p; drawMain(); } }, h('span', { class: cls }, sign), p));
        clear(right, h('div', { class: 'pad' },
          h('div', { class: 'row', style: { marginBottom: '10px' } }, h('b', null, 'Revision ' + n), h('span', { class: 'dim' }, fmtDate(df.date)), h('span', { class: 'grow' }),
            h('span', { class: 'mono diff-a' }, '+' + df.added.length), h('span', { class: 'mono diff-c' }, '~' + df.changed.length), h('span', { class: 'mono diff-r' }, '−' + df.removed.length)),
          h('div', { class: 'tree' }, fl('diff-a', '+', df.added, n), fl('diff-c', '~', df.changed, n), fl('diff-r', '−', df.removed, n - 1)),
          !df.added.length && !df.changed.length && !df.removed.length ? h('div', { class: 'empty' }, 'No file changes (merge or metadata only)') : null));
      };
      drawRevs(); drawDiff();
    },
  };
  w.onOpts = o => { if (o.desk) { st.desk = o.desk; st.file = null; st.rev = null; st.diffRev = null; } if (o.tab) st.tab = o.tab; drawList(); drawMain(); };
  const off = on('desks', () => { drawList(); delete cache['d:' + st.desk]; });
  drawList(); drawMain();
  return () => off();
};
function hiLine(s, mark) {
  // very light highlighting: comments, strings, runes/keywords
  const frag = document.createDocumentFragment();
  const re = mark === 'hoon'
    ? /(::.*$)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(\+\+|\+\$|\+\*|\|[_%=.:^~*@$-]|=[/|<>.;:*?,~^+-]|\?[:.~>|^=&+-]|%[-+~*^=]|\^[-+~=*.|]|;[~;:/<>]|:[-~_+^*]|~[|&$%%<>=!])|(%[a-z][a-z0-9-]*)/g
    : /(\/\/.*$|\/\*.*?\*\/|<!--.*?-->)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`[^`]*`)|\b(const|let|var|function|return|if|else|for|while|import|export|from|class|new|async|await|true|false|null|undefined)\b()/g;
  let i = 0, m;
  while ((m = re.exec(s))) {
    if (m.index > i) frag.append(s.slice(i, m.index));
    const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? (mark === 'hoon' ? 'r' : 'k') : 'k';
    frag.append(h('span', { class: cls }, m[0]));
    i = re.lastIndex;
    if (m[0] === '') re.lastIndex++;
  }
  if (i < s.length) frag.append(s.slice(i));
  return frag;
}
function codeBlock(text, path) {
  const mark = (path.split('/').pop() || '');
  const lines = text.split('\n'), pre = h('pre', { class: 'code' });
  const hl = lines.length < 4000 && /^(hoon|js|css|html|json|ts)$/.test(mark);
  for (const ln of lines) pre.append(h('span', { class: 'l' }, hl ? hiLine(ln, mark) : ln, '\n'));
  return pre;
}

/* ---- app center ---- */
VIEWS.center = (root, w) => {
  const st = { tab: (w.opts && w.opts.tab) || 'installed', ship: (w.opts && w.opts.ship) || null, q: '' };
  const pane = h('div', { class: 'pane' });
  root.append(pane);
  const draw = () => {
    const body = h('div', { class: 'scroll' });
    clear(pane,
      h('div', { class: 'tabs' },
        h('button', { class: 'tab' + (st.tab === 'installed' ? ' on' : ''), onclick: () => { st.tab = 'installed'; draw(); } }, 'Installed', h('span', { class: 'badge z' }, S.desks.length)),
        h('button', { class: 'tab' + (st.tab === 'get' ? ' on' : ''), onclick: () => { st.tab = 'get'; draw(); } }, 'Get apps'),
        h('span', { class: 'grow' }),
        h('button', { class: 'wb', title: 'Refresh', onclick: () => { loadDesks(); loadAllies(); } }, icon('refresh'))),
      body);
    st.tab === 'installed' ? installed(body) : getApps(body);
  };
  const installed = b => {
    const rows = S.desks;
    add(b, h('table', { class: 't' },
      h('thead', null, h('tr', null, ['', 'App', 'Desk', 'Version', 'Source', 'Status', 'Agents', ''].map(x => h('th', null, x)))),
      h('tbody', null, rows.map(d => {
        const k = d.docket || {}, live = d.agents.filter(a => a.live).length;
        return h('tr', { oncontextmenu: e => { e.preventDefault(); menu(e.clientX, e.clientY, [{ label: 'Inspect', icon: 'info', on: () => inspect(d.desk) }, launchable(d) ? { label: 'Open', on: () => openApp(d.desk) } : null]); } },
          h('td', { style: { width: '28px' } }, appIcon(d.desk, 'sm')),
          h('td', null, k.title || h('span', { class: 'dim' }, '—')),
          h('td', { class: 'mono' }, '%' + d.desk),
          h('td', { class: 'mono dim' }, k.version || ''),
          h('td', { class: 'mono dim' }, srcText(d)),
          h('td', null, zestChip(d)),
          h('td', { class: 'mono dim' }, d.agents.length ? live + '/' + d.agents.length : ''),
          h('td', { style: { textAlign: 'right' } }, h('span', { class: 'row', style: { justifyContent: 'flex-end' } },
            h('button', { class: 'btn ib', title: 'Inspect', onclick: () => inspect(d.desk) }, icon('info')),
            deskActions(d, { compact: true }))));
      }))));
  };
  const getApps = b => {
    const inp = h('input', { class: 'inp grow', placeholder: '~ship that publishes apps', value: st.ship || '', spellcheck: 'false', onkeydown: e => { if (e.key === 'Enter') look(); } });
    const look = async () => {
      const s = inp.value.trim().replace(/^([a-z])/, '~$1');
      if (!/^~[a-z-]{3,}$/.test(s)) return toast('Not a ship name', 'bad');
      st.ship = s;
      if (!S.allies[s]) { try { await post('/ally/' + s); toast('Asking ' + s + ' for its apps…'); } catch (e) { toast('Could not add ' + s, 'bad'); } }
      draw(); pollTreaties(s);
    };
    const allies = Object.keys(S.allies).sort();
    const side = h('div', { class: 'side' }, h('div', { class: 'row', style: { padding: '6px' } }, inp, h('button', { class: 'btn ib', onclick: look }, icon('search'))),
      h('div', { class: 'slist' }, allies.map(a => h('div', { class: 'si' + (st.ship === a ? ' on' : ''), onclick: () => { st.ship = a; draw(); pollTreaties(a); } },
        h('span', { class: 'n mono' }, a), h('span', { class: 'd' }, S.allies[a].length)))));
    const main = h('div', { class: 'main' }, h('div', { class: 'scroll pad' }, st.ship ? shipApps(st.ship) : h('div', { class: 'empty' }, 'Pick a publisher, or look one up')));
    b.style.overflow = 'hidden';
    add(b, h('div', { class: 'split', style: { height: '100%' } }, side, main));
  };
  const shipApps = s => {
    const ts = S.treaties[s];
    if (!ts) return h('div', { class: 'empty' }, 'Waiting for ' + s + '…');
    const list = Object.values(ts).sort((a, b) => a.title.localeCompare(b.title));
    if (!list.length) return h('div', { class: 'empty' }, s + ' publishes no apps (or hasn\'t answered yet)');
    return h('div', null, h('div', { class: 'lbl sec' }, list.length + ' apps from ' + s),
      h('div', { class: 'cards' }, list.map(t => {
        const have = S.byDesk[t.desk], same = have && have.sync && have.sync.ship === s;
        const ic = h('span', { class: 'ai big', style: { backgroundColor: '#' + (t.color || '0x333').replace(/^0x/, '').replace(/\./g, '').padStart(6, '0') } }, (t.title || '?')[0]);
        if (t.image && /^https:\/\//.test(t.image)) { const im = new Image(); im.onload = () => { ic.style.backgroundImage = `url("${t.image.replace(/"/g, '%22')}")`; ic.textContent = ''; }; im.src = t.image; }
        return h('div', { class: 'card' }, ic, h('div', { class: 'grow' },
          h('div', { class: 'row' }, h('b', { class: 'ell' }, t.title), h('span', { class: 'mono faint' }, '%' + t.desk), h('span', { class: 'grow' }), h('span', { class: 'mono dim' }, t.version)),
          h('div', { class: 'info' }, t.info),
          h('div', { class: 'row' },
            same && have.zest === 'live' ? h('button', { class: 'btn', onclick: () => openApp(t.desk) }, 'Open') :
              have && have.zest === 'live' ? h('span', { class: 'chip warn', title: 'a desk with this name is installed from ' + srcText(have) }, 'name taken') :
                h('button', { class: 'btn pri', onclick: () => install(s, t.desk) }, have ? 'Reinstall' : 'Install'),
            t.website ? h('a', { href: t.website, target: '_blank', rel: 'noopener', class: 'dim' }, 'website') : null,
            t.license ? h('span', { class: 'faint mono' }, t.license) : null)));
      })));
  };
  const install = async (s, d) => {
    try { await post(`/install/${s}/${d}`); toast(`Installing %${d} from ${s}…`, 'ok'); }
    catch (e) { return toast('Install failed: ' + e.message, 'bad'); }
    let n = 0; const t = setInterval(async () => {
      await loadDesks(); n++;
      const x = S.byDesk[d];
      if ((x && x.zest === 'live' && x.docket && ['glob', 'site'].includes(x.docket.chad)) || n > 40) { clearInterval(t); if (x && x.zest === 'live') toast(`%${d} installed`, 'ok'); }
    }, 3000);
  };
  const offs = [on('desks', draw), on('treaty', draw)];
  draw(); loadAllies();
  if (st.ship) pollTreaties(st.ship);
  w.onOpts = o => { Object.assign(st, o); draw(); if (o.ship) { const inpE = $('.side .inp', pane); if (inpE) inpE.value = o.ship; } };
  return () => offs.forEach(f => f());
};
async function loadAllies() {
  try { const a = await scry('treaty', '/allies'); S.allies = a.ini || {}; emit('treaty'); } catch { }
}
const polling = new Set();
async function pollTreaties(s) {
  if (polling.has(s)) return; polling.add(s);
  for (let i = 0; i < 12; i++) {
    try {
      const t = await scry('treaty', '/treaties/' + s);
      const m = {}; for (const [k, v] of Object.entries(t.ini || {})) m[k] = v;
      const had = S.treaties[s] && Object.keys(S.treaties[s]).length;
      S.treaties[s] = m; emit('treaty');
      if (Object.keys(m).length && (had || i > 0)) break;
      if (Object.keys(m).length) break;
    } catch { }
    await new Promise(r => setTimeout(r, 2500));
  }
  polling.delete(s); loadAllies();
}

/* ---- system monitor ---- */
VIEWS.monitor = root => {
  const pane = h('div', { class: 'pane' });
  root.append(pane);
  const t0 = Date.now();
  const draw = () => {
    const v = S.vitals;
    if (!v) return clear(pane, h('div', { class: 'empty' }, 'Loading'));
    const kpi = (l, val, sub, sp) => h('div', { class: 'kpi' }, h('div', { class: 'lbl' }, l), h('div', { class: 'v' }, val, sub ? h('small', null, ' ' + sub) : null), sp || null);
    const up = Math.floor((Date.now() - t0) / 1000);
    clear(pane, h('div', { class: 'scroll' },
      h('div', { class: 'kpis' },
        kpi('Latency', NET.ok ? (NET.lat ?? '–') : '—', 'ms', spark(NET.hist, 120, 22)),
        kpi('Peers', v.peers.toLocaleString()),
        kpi('Desks', v.desksLive, '/ ' + v.desks),
        kpi('Agents', v.agentsLive, '/ ' + v.agents),
        kpi('OTA', v.desksSyncing, 'syncing' + (v.desksBlocked ? ` · ${v.desksBlocked} blocked` : '')),
        kpi('Eyre', v.bindings, 'bindings'),
        kpi('Notifications', S.hark.n),
        kpi('Session', NET.authLost ? 'expired' : 'ok', '')),
      h('div', { class: 'pad grid2' },
        h('div', null,
          h('div', { class: 'lbl sec' }, 'Identity'),
          kvf('Ship', h('span', { class: 'row' }, h('span', { class: 'mono ell grow', title: v.ship }, v.ship), copyBtn(v.ship))),
          kvf('Class', v.class),
          kvf('Chain', h('span', { class: 'mono' }, v.chain.map(shortShip).join(' → '))),
          kvf('Life · rift', h('span', { class: 'mono' }, v.life + ' · ' + v.rift)),
          kvf('Ship time', new Date(v.now * 1000).toLocaleString())),
        h('div', null,
          h('div', { class: 'lbl sec' }, 'Kernel'),
          kvf('Kelvin', h('span', { class: 'mono' }, v.kernel.join(', '))),
          kvf('%base', h('span', { class: 'mono', title: v.baseHash }, shortHash(v.baseHash) + ' · rev ' + v.baseRev)),
          kvf('Updates', v.baseSync ? h('span', { class: 'mono' }, 'from ' + v.baseSync) : h('span', { class: 'warn' }, 'no OTA source for %base')),
          kvf('Page up', h('span', { class: 'mono' }, Math.floor(up / 3600) + 'h ' + pad2(Math.floor(up / 60) % 60) + 'm')))),
      h('div', { class: 'pad', style: { paddingTop: 0 } }, h('div', { class: 'lbl sec' }, 'Desks')),
      h('table', { class: 't' },
        h('thead', null, h('tr', null, ['Desk', 'Status', 'Source', 'Agents', 'Hash'].map(x => h('th', null, x)))),
        h('tbody', null, S.desks.map(d => h('tr', { style: { cursor: 'pointer' }, onclick: () => inspect(d.desk) },
          h('td', null, h('span', { class: 'row' }, appIcon(d.desk, 'sm'), h('span', { class: 'mono' }, '%' + d.desk))),
          h('td', null, zestChip(d)),
          h('td', { class: 'mono dim' }, srcText(d)),
          h('td', { class: 'mono' }, d.agents.map(a => h('span', { class: a.live ? '' : 'faint', style: { marginRight: '8px' } }, a.name))),
          h('td', { class: 'mono faint', title: d.hash }, shortHash(d.hash))))))));
  };
  const offs = [on('vitals', draw), on('desks', draw), on('hark', draw)];
  draw();
  const t = setInterval(loadVitals, 5000);
  return () => { clearInterval(t); offs.forEach(f => f()); };
};

/* ---- settings ---- */
VIEWS.settings = (root, w) => {
  const pane = h('div', { class: 'pane' });
  root.append(pane);
  const L = S.L, p = L.prefs;
  const commit = () => { applyPrefs(); renderWidgets(); renderTasks(); saveLayout(); draw(); };
  const draw = () => {
    const tzs = (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : ['UTC']);
    const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const tzSel = h('select', { class: 'inp grow' }, tzs.map(z => h('option', { value: z, selected: z === here }, z)));
    const tzLbl = h('input', { class: 'inp', placeholder: 'Label', style: { width: '120px' } });
    const wxIn = h('input', { class: 'inp grow', placeholder: 'City', value: '' });
    const wxRes = h('div');
    const findCity = async () => {
      clear(wxRes, h('div', { class: 'dim' }, 'Searching…'));
      try {
        const r = await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&name=' + encodeURIComponent(wxIn.value.trim()))).json();
        clear(wxRes, (r.results || []).map(c => h('div', { class: 'si', onclick: () => { L.weather = { name: c.name, lat: c.latitude, lon: c.longitude }; S.weather = null; saveLayout(); loadWeather(true); draw(); } },
          h('span', { class: 'n' }, [c.name, c.admin1, c.country_code].filter(Boolean).join(', ')), h('span', { class: 'd' }, c.latitude.toFixed(2) + ',' + c.longitude.toFixed(2)))));
        if (!(r.results || []).length) clear(wxRes, h('div', { class: 'dim' }, 'No matches'));
      } catch { clear(wxRes, h('div', { class: 'bad' }, 'Lookup failed')); }
    };
    const seg = (key, opts) => h('div', { class: 'seg', style: { width: '380px' } }, opts.map(([v, l]) => h('button', { class: p[key] === v ? 'on' : '', onclick: () => { p[key] = v; if (key === 'units') { S.weather = null; loadWeather(true); } commit(); } }, l)));
    const toggle = (key, l) => h('label', { class: 'row', style: { cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: !!p[key], onchange: e => { p[key] = e.target.checked; commit(); } }), l);
    clear(pane, h('div', { class: 'scroll pad' },
      h('div', { class: 'lbl sec', id: 'set-look' }, 'Appearance'),
      kvf('Accent', h('span', { class: 'row' }, ACCENTS.map(c => h('span', { class: 'sw' + (p.accent === c ? ' on' : ''), style: { background: c }, onclick: () => { p.accent = c; commit(); } })),
        h('input', { type: 'color', value: p.accent, style: { width: '28px', height: '20px', border: 0, background: 'none', padding: 0 }, oninput: e => { p.accent = e.target.value; applyPrefs(); }, onchange: e => { p.accent = e.target.value; commit(); } }))),
      kvf('Wallpaper', seg('wall', WALLS.map(x => [x, x]))),
      kvf('Clock', h('span', { class: 'row', style: { gap: '16px' } }, toggle('h24', '24-hour'), toggle('seconds', 'Seconds'))),
      kvf('Widgets', h('span', { class: 'row', style: { gap: '16px' } }, toggle('widgets', 'Show on desktop'), toggle('motion', 'Animated wallpaper'))),
      kvf('Units', seg('units', [['f', '°F · mph'], ['c', '°C · km/h']])),

      h('div', { class: 'lbl sec', id: 'set-clocks' }, 'World clocks'),
      L.clocks.map((c, i) => h('div', { class: 'f' }, h('span', null, c.label), h('span', { class: 'row' }, h('span', { class: 'mono dim grow' }, c.tz + '  ' + tzOffset(c.tz)),
        h('button', { class: 'btn ib', disabled: i === 0, onclick: () => { L.clocks.splice(i - 1, 0, L.clocks.splice(i, 1)[0]); commit(); } }, '↑'),
        h('button', { class: 'btn ib', onclick: () => { L.clocks.splice(i, 1); commit(); renderTray(); } }, icon('x'))))),
      h('div', { class: 'row', style: { marginTop: '6px' } }, tzSel, tzLbl, h('button', { class: 'btn', onclick: () => { const z = tzSel.value; L.clocks.push({ tz: z, label: tzLbl.value.trim() || z.split('/').pop().replace(/_/g, ' ') }); commit(); renderTray(); } }, icon('plus'), 'Add')),

      h('div', { class: 'lbl sec', id: 'set-weather' }, 'Weather location'),
      kvf('Current', h('span', { class: 'mono' }, `${L.weather.name}  ${(+L.weather.lat).toFixed(2)}, ${(+L.weather.lon).toFixed(2)}`)),
      h('div', { class: 'row', style: { marginTop: '6px' } }, wxIn, h('button', { class: 'btn', onclick: findCity }, icon('search'), 'Find')),
      wxRes,

      h('div', { class: 'lbl sec' }, 'Widgets'),
      h('div', { class: 'row', style: { flexWrap: 'wrap' } }, Object.entries(WIDGETS).map(([k, T]) => h('button', { class: 'btn', onclick: () => addWidget(k) }, icon('plus'), T.title + (hasW(k) && k !== 'notes' ? ' ✓' : '')))),
      h('div', { class: 'row', style: { marginTop: '6px' } }, h('button', { class: 'btn', onclick: () => { L.widgets = defWidgets(); commit(); } }, 'Reset widget layout')),

      h('div', { class: 'lbl sec' }, 'Taskbar'),
      L.pinned.map((k, i) => { const a = appInfo(k); return h('div', { class: 'f' }, h('span', null, appIcon(k, 'sm')), h('span', { class: 'row' }, h('span', { class: 'grow' }, a ? a.title : k + ' (missing)'),
        h('button', { class: 'btn ib', disabled: i === 0, onclick: () => { L.pinned.splice(i - 1, 0, L.pinned.splice(i, 1)[0]); commit(); } }, '↑'),
        h('button', { class: 'btn ib', onclick: () => { L.pinned.splice(i, 1); commit(); } }, icon('x')))); }),

      h('div', { class: 'lbl sec' }, 'Layout'),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => { const b = new Blob([JSON.stringify(S.L, null, 2)], { type: 'application/json' }); const a = h('a', { href: URL.createObjectURL(b), download: 'vantage-layout.json' }); a.click(); } }, 'Export'),
        h('button', { class: 'btn', onclick: () => { const f = h('input', { type: 'file', accept: 'application/json' }); f.onchange = async () => { try { const j = JSON.parse(await f.files[0].text()); if (!j || j.v !== 1) throw 0; S.L = Object.assign(defLayout(), j); saveLayout(); setTimeout(() => location.reload(), 900); } catch { toast('Not a vantage layout', 'bad'); } }; f.click(); } }, 'Import'),
        h('button', { class: 'btn danger', onclick: async () => { if (!await confirmAct('Reset the whole desktop (windows, widgets, pins, clocks, notes)?')) return; S.L = defLayout(); S.L.widgets = defWidgets(); [...WM.wins.values()].forEach(closeWin); commit(); } }, 'Reset everything')),
      h('div', { class: 'faint mono', style: { marginTop: '18px' } }, 'vantage · layout saved on your ship · ' + (JSON.stringify(S.L).length / 1024).toFixed(1) + ' kB')));
    const sec = w.opts && w.opts.sec;
    if (sec) { const el = $('#set-' + sec, pane); if (el) el.scrollIntoView(); }
  };
  w.onOpts = o => { w.opts = o; draw(); };
  draw();
  const off = on('desks', draw);
  return off;
};

/* ================= mobile ================= */
const isMobile = () => innerWidth < 760 || (matchMedia('(pointer: coarse)').matches && innerWidth < 1000);
function renderMobile() {
  const m = $('#mhome'); if (!m) return;
  const anyOpen = WM.focus && !WM.focus.min;
  m.style.display = anyOpen ? 'none' : '';
  if (anyOpen) return;
  $$('.wdg', m).forEach(e => (e._off || []).forEach(f => f()));
  const { sys, apps } = launchItems();
  const tile = a => h('button', { class: 'lt', onclick: () => openApp(a.key) }, appIcon(a.key, 'big'), h('span', { class: 'n' }, a.title));
  clear(m,
    h('div', { class: 'lgrid' }, apps.map(tile)),
    h('div', { class: 'lsec lbl' }, 'System'), h('div', { class: 'lgrid' }, sys.map(tile)),
    S.L.prefs.widgets ? h('div', { class: 'mw' }, S.L.widgets.filter(x => x.type !== 'notes' || true).map(wd => widgetEl(wd, true))) : null);
  needData();
}
function applyMode() {
  const mob = isMobile();
  document.body.classList.toggle('mobile', mob);
  if (mob) renderMobile();
}

/* ================= boot ================= */
/* framed (e.g. embedded on tylerirl.com): let the host page's background show through */
const FRAMED = (() => { try { return window.top !== window.self; } catch { return true; } })();

/* ================= isoline wallpaper =================
   hairline contours of a slowly warping noise field, tinted by the accent */
const WALL = (() => {
  let cv, gl, prog, raf = 0, on = false, anim = true, col = [139, 233, 253], t0 = performance.now(), last = 0, uRes, uTime, uA, uB;
  const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec3 uA; uniform vec3 uB;
out vec4 o;
float hs(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hs(i), hs(i + vec2(1, 0)), u.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float v = 0., a = .5; mat2 m = mat2(.8, .6, -.6, .8);
  for (int i = 0; i < 5; i++) { v += a * ns(p); p = m * p * 2.03; a *= .5; } return v; }
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  float t = uTime * .018;
  vec2 q = vec2(fbm(uv * 1.3 + vec2(t, -t * .7)), fbm(uv * 1.3 + vec2(5.2 - t * .8, 1.3 + t)));
  float f = fbm(uv * 1.05 + q * 1.4);
  float lv = f * 13.;
  float g = min(fract(lv), 1. - fract(lv));
  float w = fwidth(lv);
  float line = 1. - smoothstep(0., w * 1.6, g);
  float glow = (1. - smoothstep(0., w * 7., g)) * .35;
  float fade = smoothstep(.32, .78, fbm(uv * .55 + vec2(-t * .5, t * .4) + 11.));
  float pulse = .55 + .45 * sin(lv * .9 - uTime * .35);
  vec3 c = mix(uA, uB, smoothstep(.3, .7, q.x));
  float vig = 1. - .55 * dot(uv * .9, uv * .9);
  o = vec4(c * (line + glow) * (.25 + .75 * fade) * pulse * vig * .95, 1.);
}`;
  const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  function init() {
    if (gl !== undefined) return !!gl;
    cv = h('canvas');
    gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' }) || null;
    if (!gl) return false;
    const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    [uRes, uTime, uA, uB] = ['uRes', 'uTime', 'uA', 'uB'].map(n => gl.getUniformLocation(prog, n));
    return true;
  }
  function size() {
    if (!cv) return;
    const s = 0.6, w = Math.max(1, Math.round(cv.clientWidth * s)), hh = Math.max(1, Math.round(cv.clientHeight * s));
    if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
  }
  function draw(now) {
    size();
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(uRes, cv.width, cv.height);
    gl.uniform1f(uTime, anim ? (now - t0) / 1000 : 40);
    const a = col.map(x => x / 255), b = [0.741, 0.576, 0.976]; // accent → dracula violet, like the site
    gl.uniform3f(uA, ...a); gl.uniform3f(uB, ...b);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    raf = 0;
    if (!on || document.hidden) return;
    if (now - last > 40) { last = now; draw(now); }
    if (anim) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (on && !raf) raf = requestAnimationFrame(loop); };
  document.addEventListener('visibilitychange', kick);
  addEventListener('resize', debounce(() => { if (on) { last = 0; kick(); } }, 100));
  return {
    run(yes, motion) {
      on = yes; anim = motion && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      const wall = $('#wall');
      if (!yes) { if (cv && cv.parentNode) cv.remove(); return; }
      if (!init()) return;
      if (!cv.parentNode) wall.prepend(cv);
      last = 0; kick();
    },
    color(rgb) { col = rgb; if (on) { last = 0; kick(); } },
  };
})();

function shell() {
  const root = $('#root');
  clear(root,
    h('div', { id: 'hdr' },
      h('button', { class: 'hb', id: 'logo', title: 'Vantage', onclick: e => logoMenu(e.currentTarget) }, icon('logo')),
      h('button', { class: 'hb', id: 'appname', onclick: e => appMenu(e.currentTarget) }, 'Desktop'),
      h('div', { class: 'sp' }),
      h('button', { class: 'hb', id: 'search', onclick: openLauncher }, icon('search'), h('span', null, 'Search'), h('kbd', null, 'Ctrl K')),
      h('div', { class: 'sp' }),
      h('div', { class: 'tray', id: 'tray' })),
    h('div', { id: 'work', oncontextmenu: deskMenu },
      h('div', { id: 'wall' }, h('span', { class: 'mark', style: { left: '12px', bottom: '8px' }, id: 'wallmark' }, 'VANTAGE')),
      h('div', { id: 'widgets' }),
      h('div', { id: 'mhome' }),
      h('div', { id: 'wins' }),
      h('div', { id: 'snap' })),
    h('div', { id: 'bar' },
      h('button', { id: 'start', title: 'Launcher (Ctrl K)', onclick: e => { if (isMobile()) { focusWin(null); renderMobile(); } else openLauncher(); } }, icon(isMobile() ? 'home' : 'logo')),
      h('div', { class: 'tsep' }),
      h('div', { id: 'tasks' }),
      h('div', { class: 'sp' }),
      h('button', { id: 'showdesk', title: 'Show desktop', onclick: showDesktop })),
    h('div', { id: 'toasts' }));
}
async function boot() {
  shell();
  document.body.classList.toggle('framed', FRAMED);
  // layout: agent first, local cache as fallback (and to paint quickly)
  let L = null;
  try { L = JSON.parse(localStorage.getItem('vantage-layout') || 'null'); } catch { }
  try { const r = await api('/layout'); if (r) L = typeof r === 'string' ? JSON.parse(r) : r; } catch { }
  S.L = Object.assign(defLayout(), L || {});
  S.L.prefs = Object.assign(defLayout().prefs, S.L.prefs || {});
  savedAt = S.L.at || 0;
  if (!(S.L.prefs.theme >= 3)) Object.assign(S.L.prefs, { theme: 3, accent: DEF_ACCENT, wall: 'isoline', motion: true }); // move older desktops onto the tylerirl theme
  applyPrefs();
  await Promise.all([loadDesks(), loadVitals()]);
  if (!L) { S.L.widgets = defWidgets(); saveLayout(); }
  S.L.pinned = S.L.pinned.filter(k => k.startsWith('sys:') || S.byDesk[k]);
  renderWidgets(); renderTasks(); renderTray();
  if (S.vitals) $('#wallmark').textContent = 'VANTAGE · ' + S.vitals.ship.toUpperCase() + ' · ' + S.vitals.kernel.join(' ').toUpperCase();
  // restore windows
  let fw = null;
  for (const s of S.L.windows || []) {
    if (s.kind === 'app' && !(S.byDesk[s.desk] && S.byDesk[s.desk].zest === 'live')) continue;
    if (s.kind !== 'app' && !VIEWS[s.kind]) continue;
    const w = openWin({ ...s, restoring: true });
    if (s.focus) fw = w;
  }
  focusWin(fw || topWin());
  applyMode();
  loadHark(); loadAllies();
  on('desks', () => { renderTasks(); renderAppName(); if (LAUNCH) LAUNCH.draw(); if (document.body.classList.contains('mobile')) renderMobile(); for (const w of WM.wins.values()) w.titleEl.textContent = winTitle(w); });
  on('hark', renderTray); on('vitals', renderTray);
  setInterval(tickClocks, 1000);
  setInterval(loadVitals, 10000);
  setInterval(loadDesks, 20000);
  setInterval(loadHark, 20000);
  setInterval(syncLayout, 15000);
  setInterval(needData, 60000);
  addEventListener('resize', debounce(() => { for (const w of WM.wins.values()) { w.loose = false; place(w); } applyMode(); }, 80));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadVitals(); loadHark(); loadDesks(); } });
  addEventListener('beforeunload', () => { persistWindows(); try { localStorage.setItem('vantage-layout', JSON.stringify(S.L)); } catch { } });
}
boot();
