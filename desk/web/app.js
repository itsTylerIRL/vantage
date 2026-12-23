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
  belloff: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z M10 20h4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 3l18 18" stroke="currentColor" stroke-width="1.8"/>',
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
  sun: '<circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  side: '<path d="M4 5h16v14H4zM9.5 5v14" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  layers: '<path d="m12 4 9 5-9 5-9-5zM3 14l9 5 9-5" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  power: '<path d="M12 3v8M7 6a7 7 0 1 0 10 0" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  users: '<circle cx="9" cy="8" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M15.5 5a3 3 0 0 1 0 6M17 14.2c2.4.6 4 2.8 4 5.8" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  moon: '<path d="M19 15A8 8 0 0 1 9 5a8 8 0 1 0 10 10z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  hand: '<path d="M8 13V6.5a1.5 1.5 0 0 1 3 0V12M11 11V4.5a1.5 1.5 0 0 1 3 0V11M14 11V5.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6 7-2.5 0-4-1.5-5.5-4L4 13.5a1.5 1.5 0 0 1 2.6-1.4L8 14" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  msg: '<path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-3.2 3.8M6.5 7.6C4.3 9.2 3 12 3 12s4 6 9 6a9 9 0 0 0 3.6-.8" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  bolt: '<path d="M13 3 5 14h6l-1 7 8-11h-6z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  cloud: '<path d="M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9.5 4.3 4.3 0 0 1 17.5 18z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  idcard: '<path d="M3 5h18v14H3z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8.5" cy="10.5" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5.5 16c0-2 1.3-3 3-3s3 1 3 3M14 10h4M14 14h4" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  image: '<path d="M3 5h18v14H3z M3 16l5-5 4 4 3-3 6 6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="15.5" cy="9" r="1.5" fill="currentColor"/>',
  edit: '<path d="M5 19l1-4L16 5l3 3L9 18z" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  trash: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  up: '<path d="M12 16V5M7 10l5-5 5 5M5 20h14" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  undo: '<path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10H9" fill="none" stroke="currentColor" stroke-width="1.8"/>',
  play: '<path d="M6 4l14 8-14 8z" fill="currentColor"/>',
  pause: '<path d="M6 4h4.500v16H6zM13.500 4H18v16h-4.500z" fill="currentColor"/>',
  next: '<path d="M5 5l10 7-10 7zM16.500 5H19v14h-2.500z" fill="currentColor"/>',
  prev: '<path d="M19 5L9 12l10 7zM5 5h2.500v14H5z" fill="currentColor"/>',
  check: '<path d="m5 12 5 5 9-10" fill="none" stroke="currentColor" stroke-width="2"/>',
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
  installPrompt: null,
  L: null, // layout (persisted in the agent)
};
addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installPrompt = e; });
async function installApp() {
  if (!S.installPrompt) return toast('Use your browser menu: Install / Add to home screen');
  S.installPrompt.prompt(); await S.installPrompt.userChoice.catch(() => { }); S.installPrompt = null;
}
const SYS = {
  explorer: { title: 'Explorer', icon: 'layers', w: 980, h: 620 },
  center: { title: 'App Center', icon: 'store', w: 900, h: 600 },
  monitor: { title: 'System Monitor', icon: 'pulse', w: 860, h: 600 },
  settings: { title: 'Settings', icon: 'gear', w: 720, h: 600 },
};
const ACCENTS = ['#8be9fd', '#50fa7b', '#ffb86c', '#ff79c6', '#bd93f9', '#ff5555', '#f1fa8c', '#eaeaea'];
const WALLS = ['isoline', 'image', 'shuffle', 'none'];
const DEF_ACCENT = '#8be9fd';
function defLayout() {
  return {
    v: 1, pinned: ['sys:messages', 'sys:explorer', 'sys:center', 'sys:terminal', 'sys:monitor'],
    windows: [], widgets: [],
    clocks: [{ tz: 'UTC', label: 'UTC' }, { tz: 'America/New_York', label: 'New York' }, { tz: 'Europe/London', label: 'London' }, { tz: 'Asia/Tokyo', label: 'Tokyo' }],
    notes: {}, weather: null,
    prefs: {
      theme: 3, accent: DEF_ACCENT, wall: 'isoline', motion: true, seconds: false, h24: true, widgets: true, units: 'f', light: false,
      net: false,          // outside requests (weather, markets): off until asked for
      dnd: false, muted: [], sysnote: false,
      hidden: [], autostart: [],
      home: { order: ['apps', 'system', 'widgets'], off: [], apps: [], system: [] }, // phone home page
    },
    recent: [],
    seen: {},     // desk -> hash we last showed: an OTA past it marks the app "updated"
    devices: {},  // per screen: its windows, where each app opens, widget spots
  };
}
function defWidgets() {
  const W = $('#work').clientWidth, x = Math.max(16, W - 296);
  return [
    { id: rid(), type: 'clock', x, y: 16 },
    { id: rid(), type: 'vitals', x, y: 206 },
    { id: rid(), type: 'notifs', x: x - 266, y: 16 },
    { id: rid(), type: 'notes', x, y: 420 },
  ];
}
/* each screen size keeps its own arrangement: open windows, where each app
   opens, where widgets sit. a new screen starts from the most similar one */
const DEVKEY = `${screen.width}x${screen.height}`;
function dev() {
  const L = S.L; L.devices = L.devices || {};
  let d = L.devices[DEVKEY];
  if (!d) {
    const [w0, h0] = [screen.width, screen.height];
    const dist = k => { const [a, b] = k.split('x').map(Number); return Math.abs(a - w0) + Math.abs(b - h0); };
    const near = Object.keys(L.devices).sort((a, b) => dist(a) - dist(b))[0];
    d = L.devices[DEVKEY] = near
      ? { windows: [], geo: { ...L.devices[near].geo }, wpos: { ...L.devices[near].wpos } }
      : { windows: L.windows || [], geo: L.geo || {}, wpos: {} }; // the single layout from before screens
    delete L.windows; delete L.geo;
  }
  d.geo = d.geo || {}; d.wpos = d.wpos || {}; d.windows = d.windows || [];
  return d;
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
  return { key, desk: key, title: k.title || key[0].toUpperCase() + key.slice(1), href: k.href, image: k.image, color: k.color, live: d.zest === 'live', d };
}
/* an app's picture. dockets give a web address, a path on the ship, or the image itself
   (data:). with none, or one that won't load, we use the icon its own page declares */
const ICON = { ok: new Map(), page: new Map() }; // docket image -> url to draw, desk -> promise of one
function tryImage(src) {
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(src); i.onerror = no; i.src = src; });
}
async function loadIcon(src) {
  await tryImage(src);
  // embedded ones can be 100 kB: keep one copy and point at it
  if (src.startsWith('data:')) try { src = URL.createObjectURL(await (await fetch(src)).blob()); } catch { }
  return src;
}
let iconBusy = Promise.resolve();
function pageIcon(a) {
  if (ICON.page.has(a.desk)) return ICON.page.get(a.desk);
  let had = {}; try { had = JSON.parse(localStorage.getItem('vantage-icons')) || {}; } catch { }
  const h0 = a.d.hash, keep = u => { try { const all = JSON.parse(localStorage.getItem('vantage-icons')) || {}; all[a.desk] = [h0, u]; localStorage.setItem('vantage-icons', JSON.stringify(all)); } catch { } return u; };
  const look = async () => {
    const r = await fetch(a.href, { credentials: 'include', headers: { accept: 'text/html' } });
    if (!r.ok || r.url.includes('/~/login') || !/html/.test(r.headers.get('content-type') || '')) return '';
    const doc = new DOMParser().parseFromString((await r.text()).slice(0, 400000), 'text/html');
    const base = new URL((doc.querySelector('base[href]') || { getAttribute: () => '' }).getAttribute('href') || '', r.url), out = [];
    const size = x => /any/.test(x) ? 512 : parseInt(x) || 0;
    const man = doc.querySelector('link[rel~="manifest"]');
    if (man) try { const mu = new URL(man.getAttribute('href'), base), m = await (await fetch(mu, { credentials: 'include' })).json(); for (const x of m.icons || []) out.push([size(x.sizes || '') || 100, new URL(x.src, mu).href]); } catch { }
    for (const l of doc.querySelectorAll('link[rel~="apple-touch-icon"], link[rel~="icon"]')) { const u = l.getAttribute('href'); if (u) out.push([size(l.getAttribute('sizes') || '') || (/svg/.test(u + l.type) ? 256 : /apple/.test(l.rel) ? 180 : 32), new URL(u, base).href]); }
    for (const [, u] of out.sort((x, y) => y[0] - x[0]).slice(0, 4)) if (/^(https?:|data:image\/)/.test(u)) try { return await tryImage(u); } catch { }
    return '';
  };
  const p = had[a.desk] && had[a.desk][0] === h0 ? Promise.resolve(had[a.desk][1])
    : (iconBusy = iconBusy.then(look, look)).then(keep, () => ''); // one app at a time, and once per version
  ICON.page.set(a.desk, p);
  return p;
}
const pale = c => { const n = parseInt(c, 16); return (n >> 16 & 255) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 165; };
function appIcon(key, cls = '') {
  const a = appInfo(key);
  if (!a) return h('span', { class: 'ai ' + cls, style: { background: '#333' } }, '?');
  if (a.sys) return h('span', { class: 'ai sys ' + cls }, icon(a.icon));
  const bg = (a.color || '26323e').padStart(6, '0');
  const el = h('span', { class: 'ai ' + cls, style: { backgroundColor: '#' + bg, color: pale(bg) ? '#10181e' : null } });
  const put = u => { el.style.backgroundImage = `url("${u.replace(/["\\\n]/g, c => encodeURIComponent(c))}")`; el.textContent = ''; };
  const src = /^(https:\/\/|\/(?!\/)|data:image\/)/.test(a.image || '') ? a.image : null, had = src && ICON.ok.get(src);
  if (typeof had === 'string') { put(had); return el; }
  el.textContent = (a.title || a.desk || '?').slice(0, 1).toUpperCase();
  const other = () => { if (a.live && isLocal(a.href)) pageIcon(a).then(u => { if (u) put(u); }); };
  if (!src) other();
  else {
    if (!had) { const pr = loadIcon(src); ICON.ok.set(src, pr); pr.then(u => ICON.ok.set(src, u), () => { }); }
    ICON.ok.get(src).then(put, other);
  }
  return el;
}
const launchable = d => d.zest === 'live' && d.docket && d.docket.href && d.desk !== 'vantage';
async function loadDesks() {
  try {
    const ds = await api('/desks');
    ds.sort((a, b) => ((a.docket && a.docket.title) || a.desk).localeCompare((b.docket && b.docket.title) || b.desk));
    const before = S.byDesk;
    S.desks = ds; S.byDesk = Object.fromEntries(ds.map(d => [d.desk, d]));
    checkUpdate();
    trackUpdates(before);
    emit('desks');
  } catch { }
}
/* an app that updated over the air since we last showed it gets a dot,
   and a toast when it happens while we watch */
function trackUpdates(before) {
  const seen = S.L.seen = S.L.seen || {};
  let dirty = false;
  for (const d of S.desks) {
    if (seen[d.desk] === undefined) { seen[d.desk] = d.hash; dirty = true; continue; }
    const was = before[d.desk];
    if (was && was.hash !== d.hash && d.sync && d.desk !== 'vantage' && d.docket) {
      const a = appInfo(d.desk);
      richToast(d.desk, [h('b', null, a.title), ' updated'], () => whatChanged(d.desk), 'What changed');
    }
  }
  if (dirty) saveLayout();
}
const isUpdated = desk => { const d = S.byDesk[desk], v = S.L.seen && S.L.seen[desk]; return !!(d && d.sync && v && v !== d.hash); };
function markSeen(desk) {
  const d = S.byDesk[desk]; if (!d || !S.L.seen || S.L.seen[desk] === d.hash) return;
  S.L.seen[desk] = d.hash; saveLayout(); renderTasks(); if (LAUNCH) LAUNCH.draw();
}
const whatChanged = desk => openSys('explorer', { desk, tab: 'history', diffRev: 'latest' });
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
    const mine = dev();
    S.L = Object.assign(defLayout(), r);
    S.L.devices = Object.assign({}, r.devices, { [DEVKEY]: mine });
    S.L.prefs = Object.assign(defLayout().prefs, r.prefs || {});
    applyPrefs(); renderWidgets(); renderTasks(); renderTray();
    const apps = () => { if (!held('apps', apps)) redrawApps(); }; apps();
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
let knownYarns = null; // ids we've already shown; null until the first load
async function loadHark() {
  try {
    const c = await scry('hark', '/all/latest');
    const ys = Object.values(c.yarns || {}).sort((a, b) => b.time - a.time);
    S.hark = { yarns: ys, n: ys.length };
    if (knownYarns) ys.filter(y => !knownYarns.has(y.id)).slice(0, 4).reverse().forEach(notify);
    knownYarns = new Set([...(knownYarns || []), ...ys.map(y => y.id)]);
    emit('hark');
  } catch { }
}
const loadHarkSoon = debounce(loadHark, 400);
function onHark(j) { // a fact from %hark /ui
  const add = j && j['add-yarn'];
  if (add && add.yarn && knownYarns && !knownYarns.has(add.yarn.id)) {
    const y = add.yarn;
    knownYarns.add(y.id);
    S.hark.yarns = [y, ...S.hark.yarns.filter(x => x.id !== y.id)]; S.hark.n = S.hark.yarns.length;
    emit('hark'); notify(y);
  } else loadHarkSoon();
}
const yarnDesk = y => (y.rope && y.rope.desk) || '';
const isMuted = desk => S.L.prefs.muted.includes(desk);
function unreadBy() {
  const m = {};
  for (const y of S.hark.yarns) { const d = yarnDesk(y); if (!isMuted(d)) m[d] = (m[d] || 0) + 1; }
  return m;
}
const yarnPlain = y => (y.con || []).map(c => typeof c === 'string' ? c : c.ship || c.emph || '').join('');
function notify(y) {
  const desk = yarnDesk(y), p = S.L.prefs;
  if (!isMuted(desk)) feedAdd(yarnPlain(y), 'note');
  if (p.dnd || isMuted(desk)) return;
  richToast(S.byDesk[desk] ? desk : 'sys:monitor', yarnText(y), () => openYarn(y), null, 7000);
  const a = appInfo(desk);
  sysNote(a ? a.title : 'Urbit', yarnPlain(y), y.id, a && a.image, () => openYarn(y));
}
async function sawRope(y) {
  S.hark.yarns = S.hark.yarns.filter(x => !(x.rope && y.rope && x.rope.desk === y.rope.desk && x.rope.thread === y.rope.thread));
  S.hark.n = S.hark.yarns.length; emit('hark');
  try { await CH.poke('hark', 'hark-action', { 'saw-rope': y.rope }); } catch { }
  setTimeout(loadHark, 1200);
}
async function sawDesk(desk) {
  S.hark.yarns = S.hark.yarns.filter(x => yarnDesk(x) !== desk); S.hark.n = S.hark.yarns.length; emit('hark');
  try { await CH.poke('hark', 'hark-action', { 'saw-seam': { desk } }); } catch { }
  setTimeout(loadHark, 1200);
}

/* ================= live connection (eyre channel) =================
   %hark and %docket push to us as things happen; polling stays as a slow fallback */
const CH = (() => {
  let uid = null, es = null, id = 0, acked = 0, retry = 0, live = false, timer = null;
  const subs = [], byId = {}, pokes = {};
  const ship = () => S.vitals && S.vitals.ship.slice(1);
  const put = acts => fetch('/~/channel/' + uid, { method: 'PUT', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(acts) });
  const subAct = s => { s.id = ++id; byId[s.id] = s; return { id: s.id, action: 'subscribe', ship: ship(), app: s.app, path: s.path }; };
  async function open() {
    timer = null;
    if (!ship()) { timer = setTimeout(open, 2000); return; }
    uid = Date.now() + '-' + rid(); acked = 0;
    try {
      const first = subs.filter(s => !s.dead), r = await put(first.map(subAct));
      if (!r.ok) throw 0;
      es = new EventSource('/~/channel/' + uid, { withCredentials: true });
      es.onopen = () => { live = true; retry = 0; emit('live'); };
      es.onmessage = msg;
      es.onerror = fail;
      const late = subs.filter(s => !s.dead && !first.includes(s)); // asked for while we were connecting
      if (late.length) put(late.map(subAct)).catch(fail);
    } catch { fail(); }
  }
  function msg(e) {
    const n = +e.lastEventId || 0;
    if (n - acked >= 20) { acked = n; put([{ id: ++id, action: 'ack', 'event-id': n }]).catch(() => { }); }
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.response === 'diff' && byId[m.id]) byId[m.id].on(m.json);
    else if (m.response === 'subscribe' && m.err && byId[m.id]) { console.warn('watch refused', byId[m.id].app, byId[m.id].path); const s = byId[m.id]; s.dead = true; delete byId[m.id]; s.dead0 && s.dead0(); }
    else if (m.response === 'quit' && byId[m.id]) { const s = byId[m.id]; delete byId[m.id]; if (!s.dead) put([subAct(s)]).catch(fail); }
    else if (m.response === 'poke' && pokes[m.id]) { const pk = pokes[m.id]; delete pokes[m.id]; m.err ? pk.no(new Error('nack')) : pk.ok(); }
  }
  function fail() {
    live = false; emit('live');
    if (es) { es.close(); es = null; }
    if (!timer) timer = setTimeout(open, Math.min(30000, 1000 * 2 ** retry++));
  }
  addEventListener('pagehide', () => { if (uid) fetch('/~/channel/' + uid, { method: 'PUT', keepalive: true, credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify([{ id: ++id, action: 'delete' }]) }); });
  return {
    watch(app, path, on, dead) { // → stop watching
      const s = { app, path, on, dead0: dead }; subs.push(s);
      if (es) put([subAct(s)]).catch(fail);
      return () => {
        if (!subs.includes(s)) return;
        subs.splice(subs.indexOf(s), 1);
        if (byId[s.id]) { delete byId[s.id]; put([{ id: ++id, action: 'unsubscribe', subscription: s.id }]).catch(() => { }); }
        s.dead = true;
      };
    },
    // several pokes in one request, in order; resolves when the ship has them
    async send(app, mark, jsons) {
      if (!uid) throw new Error('no channel');
      const r = await put(jsons.map(json => ({ id: ++id, action: 'poke', ship: ship(), app, mark, json })));
      if (!r.ok) throw new Error('http ' + r.status);
    },
    start() { if (!uid && !timer) open(); },
    get live() { return live; },
    poke(app, mark, json) {
      if (!uid) return Promise.reject(new Error('no channel'));
      const pid = ++id;
      return new Promise((ok, no) => {
        pokes[pid] = { ok, no };
        put([{ id: pid, action: 'poke', ship: ship(), app, mark, json }]).then(r => { if (!r.ok) no(new Error('http ' + r.status)); }).catch(no);
        setTimeout(() => { if (pokes[pid]) { delete pokes[pid]; ok(); } }, 8000); // no ack (stream down): assume it landed
      });
    },
  };
})();

/* ================= pals ================= */
const PALS = { ok: false, list: [], st: {}, at: 0 };
async function loadPals() {
  try {
    const j = await scry('pals', '/json');
    const out = Object.keys(j.outgoing || {}).map(x => x.replace(/^~/, '')), inc = Object.keys(j.incoming || {}).map(x => x.replace(/^~/, ''));
    PALS.list = [...new Set([...out, ...inc])].sort().map(x => ({ ship: '~' + x, mutual: out.includes(x) && inc.includes(x), theirs: !out.includes(x) }));
    PALS.ok = true;
  } catch { PALS.ok = false; }
  emit('pals');
}
/* reachability, via landscape's %vitals: poke a check, read the verdict a bit later */
async function checkPals() {
  if (!PALS.ok || !PALS.list.length) return;
  PALS.at = Date.now();
  const ships = PALS.list.slice(0, 40).map(p => p.ship);
  // a check from the last 10 minutes is good enough to show while we run a fresh one
  await Promise.all(ships.map(async s => {
    try { const v = await scry('vitals', '/ship/' + s); const c = v.status && v.status.complete; if (c && c !== 'no-data' && Date.now() - v.timestamp < 600e3) PALS.st[s] = c === 'yes' ? 'online' : 'offline'; } catch { }
  }));
  ships.forEach(s => { if (!PALS.st[s]) PALS.st[s] = 'checking'; });
  emit('pals');
  await Promise.all(ships.map(s => CH.poke('vitals', 'run-check', s).catch(() => { })));
  for (const wait of [4000, 8000, 15000]) {
    await new Promise(r => setTimeout(r, wait));
    await Promise.all(ships.map(async s => {
      try {
        const v = await scry('vitals', '/ship/' + s);
        const c = v.status && v.status.complete;
        if (c === 'yes') PALS.st[s] = 'online'; else if (c && c !== 'no-data') PALS.st[s] = 'offline';
      } catch { PALS.st[s] = 'unknown'; }
    }));
    emit('pals');
  }
  ships.forEach(s => { if (PALS.st[s] === 'checking') PALS.st[s] = 'unknown'; });
  emit('pals');
}
const palsOnline = () => PALS.list.filter(p => PALS.st[p.ship] === 'online').length;

/* tiny pub/sub so open views redraw when data lands */
const subs = {};
const on = (ev, f) => { (subs[ev] = subs[ev] || new Set()).add(f); return () => subs[ev].delete(f); };
const emit = ev => { if (held('emit:' + ev, () => emit(ev))) return; (subs[ev] || []).forEach(f => { try { f(); } catch (e) { console.error(e); } }); };
/* nothing redraws under a finger: iOS drops the tap if what it landed on is replaced,
   or if new buttons appear, before the click. updates wait for the click, or a moment
   after the finger lifts */
const HOLD = { on: false, t: 0, q: new Map() };
function held(key, f) { if (HOLD.on) HOLD.q.set(key, f); return HOLD.on; }
function letGo() {
  clearTimeout(HOLD.t); HOLD.on = false;
  const fs = [...HOLD.q.values()]; HOLD.q.clear();
  if (fs.length) setTimeout(() => fs.forEach(f => f()), 0);
}
document.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  HOLD.on = true; clearTimeout(HOLD.t); HOLD.t = setTimeout(letGo, 5000);
}, true);
document.addEventListener('pointerup', e => { if (HOLD.on) { clearTimeout(HOLD.t); HOLD.t = setTimeout(letGo, 450); } }, true);
for (const ev of ['pointercancel', 'click']) document.addEventListener(ev, () => { if (HOLD.on) letGo(); }, true);

/* ================= toasts / menus / popups ================= */
/* a banner with an app icon; click it to act on it */
function richToast(key, body, onGo, goLabel, ms = 6000) {
  const box = $('#toasts'); if (!box) return;
  while (box.children.length > 4) box.firstChild.remove();
  let t;
  const close = () => { t.classList.add('out'); setTimeout(() => t.remove(), 200); };
  t = h('div', { class: 'toast rich', onclick: e => { if (e.target.closest('.x')) return; close(); onGo && onGo(); } },
    appIcon(key, 'sm'), h('div', { class: 'grow tb' }, body),
    goLabel ? h('span', { class: 'go' }, goLabel) : null,
    h('button', { class: 'x', title: 'Dismiss', onclick: close }, icon('x')));
  box.append(t);
  let tm = 0;
  const arm = () => { if (document.hidden) document.addEventListener('visibilitychange', arm, { once: true }); else tm = setTimeout(close, ms); }; // nobody's looking: wait until they are
  arm();
  t.onmouseenter = () => clearTimeout(tm); t.onmouseleave = () => { tm = setTimeout(close, 2500); };
}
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
function popUnder(btn, el) { if (!btn.isConnected && btn.id) btn = $('#' + btn.id) || btn; /* the tray was redrawn */ const r = btn.getBoundingClientRect(); openPop(el, r.right - 10 > innerWidth / 2 ? r.right - el.offsetWidth : r.left, r.bottom + 4, btn); const rr = el.getBoundingClientRect(); el.style.left = clamp(r.right - rr.width, 4, innerWidth - rr.width - 4) + 'px'; }
/* touch: a long press is a right-click. iOS never sends contextmenu, Android does,
   so we send our own and drop the native one if it follows. */
const TOUCH = matchMedia('(hover: none)');
const LP = { t: 0, at: 0, x: 0, y: 0, eat: false }; // eat: swallow the click that ends this touch
document.addEventListener('pointerdown', e => {
  LP.eat = false; clearTimeout(LP.t);
  if (e.pointerType !== 'touch' || !e.isPrimary) return;
  LP.x = e.clientX; LP.y = e.clientY;
  const el = e.target;
  LP.t = setTimeout(() => {
    if (!el.isConnected) return;
    const ev = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: LP.x, clientY: LP.y, view: window });
    el.dispatchEvent(ev);
    if (ev.defaultPrevented) { LP.eat = true; LP.at = Date.now(); if (navigator.vibrate) navigator.vibrate(8); }
  }, 480);
}, true);
document.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - LP.x, e.clientY - LP.y) > 10) clearTimeout(LP.t); }, true);
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => clearTimeout(LP.t), true);
document.addEventListener('contextmenu', e => {
  if (!e.isTrusted) return;
  clearTimeout(LP.t);
  if (Date.now() - LP.at < 1500) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
document.addEventListener('click', e => { if (LP.eat) { LP.eat = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener('pointerdown', e => {
  if (!popEl || popEl.contains(e.target) || (popOwner && popOwner.contains(e.target))) return;
  closePop();
  if (e.pointerType === 'touch') LP.eat = true; // a tap outside only dismisses
}, true);
/* backstop: a clean tap that never got its click (iOS decides some are hovers) gets one.
   not on things the browser handles itself, and not for a touch that stops a scroll */
const TAP = { x: 0, y: 0, at: 0, el: null, t: 0, scroll: 0, made: 0 };
document.addEventListener('scroll', () => { TAP.scroll = Date.now(); TAP.el = null; clearTimeout(TAP.t); }, true);
document.addEventListener('pointerdown', e => {
  clearTimeout(TAP.t); TAP.el = null; TAP.made = 0;
  if (e.pointerType !== 'touch' || !e.isPrimary || Date.now() - TAP.scroll < 150 || e.target.closest('a, input, textarea, select, label, iframe, video, audio')) return;
  Object.assign(TAP, { x: e.clientX, y: e.clientY, at: Date.now(), el: e.target });
}, true);
document.addEventListener('pointercancel', () => { TAP.el = null; }, true);
document.addEventListener('pointerup', e => {
  const el = TAP.el; TAP.el = null;
  if (!el || e.pointerType !== 'touch' || Date.now() - TAP.at > 450 || Math.hypot(e.clientX - TAP.x, e.clientY - TAP.y) > 10) return;
  TAP.t = setTimeout(() => {
    if (!el.isConnected) return;
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: TAP.x, clientY: TAP.y, view: window }));
    TAP.made = Date.now();
  }, 350);
}, true);
addEventListener('click', e => { // on window: before every other click handler
  if (!e.isTrusted) return;
  clearTimeout(TAP.t);
  if (Date.now() - TAP.made < 700) { TAP.made = 0; e.preventDefault(); e.stopImmediatePropagation(); } // the real one, late
}, true);
async function confirmAct(msg) { return window.confirm(msg); }

/* ================= window manager ================= */
const WM = { wins: new Map(), z: 100, focus: null };
const inMobile = () => document.body.classList.contains('mobile');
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
  const g = !spec.restoring && dev().geo[appKey(spec)];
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
  bar.addEventListener('dblclick', e => { if (!inMobile() && !e.target.closest('.wb')) toggleMax(w); });
  bar.addEventListener('click', e => { if (inMobile() && !e.target.closest('.wb')) { const b = bar.getBoundingClientRect(); winMenu(w, 8, b.bottom + 2); } });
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
/* something to watch while an app loads, over its (white) frame */
function cover(w) {
  if (w.uncover) return;
  const el = h('div', { class: 'cover' }, h('span', null, winTitle(w))), t0 = performance.now();
  LOADER.run(el); w.body.append(el);
  const late = setTimeout(() => w.uncover && w.uncover(), 20e3);
  w.uncover = () => { // no shorter than a blink, or a quick app just flashes
    w.uncover = null; clearTimeout(late);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, Math.max(0, 500 - (performance.now() - t0)));
  };
}
const busy = () => { const el = h('div', { class: 'busy' }); LOADER.run(el); return el; };
function mountContent(w) {
  if (w.kind === 'app') {
    const a = appInfo(w.desk);
    const url = w.url || (a && a.href) || '/apps/' + w.desk + '/';
    const fr = h('iframe', { src: url, allow: 'clipboard-read; clipboard-write; fullscreen; autoplay; microphone; camera; geolocation; display-capture' });
    fr.addEventListener('load', () => { w.uncover && w.uncover(); hookFrame(w, fr); });
    w.frame = fr;
    add(w.body, fr); cover(w);
  } else {
    const view = VIEWS[w.kind];
    w.cleanup = view ? view(w.body, w) : null;
  }
}
function hookFrame(w, fr) {
  try {
    const cw = fr.contentWindow, doc = cw.document;
    cw.addEventListener('pagehide', () => dropApp(w));
    doc.addEventListener('pointerdown', () => { closePop(); focusWin(w); }, true);
    doc.addEventListener('keydown', globalKeys, true);
    SAVER.watch(doc);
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
  if (!w) { WM.focus = null; $$('.win.focused').forEach(e => e.classList.remove('focused')); renderTasks(); renderAppName(); if (inMobile()) renderMobile(); return; }
  // already in front: every touch in a window comes through here, so change nothing
  if (WM.focus === w && !w.min && w.el.classList.contains('focused') && (inMobile() || +w.el.style.zIndex === WM.z)) return;
  if (w.min) { w.min = false; }
  if (WM.focus !== w || +w.el.style.zIndex !== WM.z) { w.z = ++WM.z; }
  WM.focus = w;
  $$('.win.focused').forEach(e => e !== w.el && e.classList.remove('focused'));
  w.el.classList.add('focused');
  place(w);
  renderTasks(); renderAppName();
  if (inMobile()) renderMobile();
}
function topWin(except) {
  let best = null;
  for (const w of WM.wins.values()) if (w !== except && !w.min && (!best || w.z > best.z)) best = w;
  return best;
}
function minimize(w) { w.min = true; place(w); if (WM.focus === w) focusWin(inMobile() ? null : topWin(w)); renderTasks(); saveLayout(); }
function rememberGeo(w) {
  dev().geo[appKey(w)] = { x: Math.round(w.x), y: Math.round(w.y), w: Math.round(w.w), h: Math.round(w.h), mode: w.mode };
}
function toggleMax(w) {
  w.el.classList.add('anim');
  w.mode = w.mode === 'max' ? 'normal' : 'max';
  place(w); setTimeout(() => w.el.classList.remove('anim'), 180); rememberGeo(w); saveLayout();
}
function snapTo(w, mode) { w.el.classList.add('anim'); w.mode = mode; place(w); setTimeout(() => w.el.classList.remove('anim'), 180); rememberGeo(w); saveLayout(); }
function closeWin(w) {
  if (w.dirty && w.dirty() && !window.confirm('Discard unsaved changes?')) return;
  if (w.cleanup) try { w.cleanup(); } catch { }
  if (!inMobile()) rememberGeo(w);
  dropApp(w); w.el.remove(); WM.wins.delete(w.id);
  if (WM.focus === w) focusWin(inMobile() ? null : topWin());
  renderTasks(); saveLayout();
  if (inMobile()) renderMobile();
}
function popOut(w) { const a = appInfo(w.desk); window.open(w.url || (a && a.href), '_blank', 'noopener'); }
function fullscreen(w) { (w.el.requestFullscreen ? w.el.requestFullscreen() : Promise.reject()).catch(() => toggleMax(w)); }
function reloadWin(w) {
  if (w.frame) { cover(w); try { w.frame.contentWindow.location.reload(); } catch { w.frame.src = w.frame.src; } }
  else { if (w.cleanup) w.cleanup(); w.body.replaceChildren(); mountContent(w); }
}
function winMenu(w, x, y) {
  const mob = inMobile();
  menu(x, y, [
    mob ? { head: winTitle(w) } : null,
    w.kind === 'app' ? { label: 'Inspect', icon: 'info', on: () => inspect(w.desk) } : null,
    { label: 'Reload', icon: 'refresh', on: () => reloadWin(w) },
    w.kind === 'app' ? { label: 'Open in new tab', icon: 'pop', on: () => popOut(w) } : null,
    ...(mob ? [] : [
      { label: 'Full screen', icon: 'expand', on: () => fullscreen(w) },
      '-',
      { head: 'Snap' },
      { label: 'Maximize', on: () => snapTo(w, 'max'), k: 'drag ↑' },
      { label: 'Left half', on: () => snapTo(w, 'l'), k: 'drag ←' },
      { label: 'Right half', on: () => snapTo(w, 'r'), k: 'drag →' },
      { label: 'Top left / right', on: () => snapTo(w, 'tl') },
      { label: 'Restore', on: () => snapTo(w, 'normal'), disabled: w.mode === 'normal' }]),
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
  if (e.button !== 0 || inMobile()) return;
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
    removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    document.body.classList.remove('drag-on'); showSnap(null);
    if (zone) snapTo(w, zone); else if (moved) { rememberGeo(w); saveLayout(); }
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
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
  const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); document.body.classList.remove('drag-on'); rememberGeo(w); saveLayout(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function persistWindows() {
  dev().windows = [...WM.wins.values()].sort((a, b) => a.z - b.z).map(w => ({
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
  markSeen(desk);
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
  renderTasks(); saveLayout(); if (inMobile()) renderMobile();
}
let dragKey = null, UNREAD = {};
function renderTasks() {
  const box = $('#tasks'); if (!box || held('tasks', renderTasks)) return;
  UNREAD = unreadBy();
  if (typeof msgUnreadTotal === 'function') UNREAD['sys:messages'] = msgUnreadTotal();
  const groups = new Map();
  for (const k of S.L.pinned) if (appInfo(k)) groups.set(k, []);
  for (const w of [...WM.wins.values()].sort((a, b) => a.id < b.id ? -1 : 1)) {
    const k = appKey(w); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(w);
  }
  const at = box.scrollLeft; let act = null;
  clear(box);
  for (const [k, ws] of groups) {
    const a = appInfo(k); if (!a) continue;
    const active = WM.focus && ws.includes(WM.focus) && !WM.focus.min;
    const un = UNREAD[k] || 0, upd = !a.sys && isUpdated(k);
    const b = h('button', {
      class: 'task' + (isPinned(k) ? ' pin' : '') + (ws.length ? ' run' : '') + (active ? ' active' : ''),
      title: a.title + (ws.length > 1 ? ` (${ws.length})` : ''), draggable: isPinned(k) && !TOUCH.matches ? 'true' : null,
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
    }, appIcon(k), h('span', { class: 'tt' }, a.title + (un ? ` · ${un} new` : '') + (upd ? ' · updated' : '')),
      un ? h('span', { class: 'nb' }, un > 99 ? '99+' : un) : upd ? h('span', { class: 'ud' }) : null);
    box.append(b);
    if (active) act = b;
  }
  box.scrollLeft = act || !box.dataset.act ? at : 0; // it scrolls on phones: stay put, unless the app in front just changed
  if (act && box.dataset.act !== act.title) act.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  box.dataset.act = act ? act.title : '';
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
  popEl.style.top = Math.max(4, r.top - popEl.offsetHeight - 6) + 'px';
}
function taskMenu(k, ws, x, y) {
  const a = appInfo(k);
  menu(x, y - 10, [
    { head: a.title },
    { label: 'Open', on: () => openApp(k) },
    !a.sys ? { label: 'New window', icon: 'plus', on: () => openApp(k, { fresh: true }) } : null,
    !a.sys ? { label: 'Open in new tab', icon: 'pop', on: () => window.open(a.href, '_blank', 'noopener') } : null,
    !a.sys ? { label: 'Inspect', icon: 'info', on: () => inspect(k) } : null,
    !a.sys && isUpdated(k) ? { label: 'What changed', icon: 'bolt', on: () => { markSeen(k); whatChanged(k); } } : null,
    UNREAD[k] ? { label: `Mark ${UNREAD[k]} read`, icon: 'check', on: () => sawDesk(k) } : null,
    { label: isPinned(k) ? 'Unpin from taskbar' : 'Pin to taskbar', icon: 'pin', on: () => togglePin(k) },
    ws.length ? '-' : null,
    ws.length ? { label: ws.length > 1 ? `Close ${ws.length} windows` : 'Close window', icon: 'x', danger: true, on: () => ws.forEach(closeWin) } : null,
  ]);
  const m = popEl; if (m) { const r = m.getBoundingClientRect(); m.style.top = Math.max(4, y - r.height - 6) + 'px'; }
}
function showDesktop() {
  if (inMobile()) return goHome();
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
    { label: 'Screensaver', icon: 'moon', on: () => SAVER.app() ? SAVER.start() : askSaver() },
    '-',
    { label: 'Open launcher', icon: 'grid', k: 'Ctrl K', on: openLauncher },
    { label: inMobile() ? 'Home' : 'Show desktop', icon: 'home', on: showDesktop },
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
  const t = $('#tray'); if (!t || held('tray', renderTray)) return;
  const v = S.vitals, p = S.L.prefs;
  const blocked = S.desks.filter(d => d.blocked).length || (v && v.desksBlocked);
  const pon = palsOnline();
  const netCls = NET.authLost ? 'bad' : !NET.ok ? 'bad' : NET.lat > 800 ? 'warn' : 'ok';
  clear(t, mediaTray(),
    blocked ? h('button', { class: 'hb', title: `${blocked} desk(s) blocked on a kernel update`, onclick: e => otaPanel(e.currentTarget) }, icon('ota', 'warn'), h('span', { class: 'mono warn' }, blocked)) : null,
    PALS.ok ? h('button', { class: 'hb', id: 'palbtn', title: 'Pals', onclick: e => palsPanel(e.currentTarget) }, icon('users'), pon ? h('span', { class: 'mono ok' }, pon) : null) : null,
    h('button', { class: 'hb', id: 'netbtn', title: NET.authLost ? 'Session expired — log in again' : NET.ok ? `Ship reachable · ${NET.lat ?? '–'} ms` : 'Ship unreachable', onclick: e => netPanel(e.currentTarget) },
      h('span', { class: 'dot ' + netCls }), h('span', { class: 'mono dim ms' }, NET.authLost ? 'login' : NET.ok ? (NET.lat ?? '–') + 'ms' : 'offline')),
    h('button', { class: 'hb', id: 'bellbtn', title: p.dnd ? 'Notifications · do not disturb' : 'Notifications', onclick: e => notifPanel(e.currentTarget) },
      icon(p.dnd ? 'moon' : 'bell'), (() => { const n = Object.values(unreadBy()).reduce((a, b) => a + b, 0); return n ? h('span', { class: 'badge' + (p.dnd ? ' z' : '') }, n > 99 ? '99+' : n) : null; })()),
    h('button', { class: 'hb', id: 'ccbtn', title: 'Control centre', onclick: e => ccPanel(e.currentTarget) }, icon('sliders')),
    h('button', { class: 'hb', id: 'clkbtn', onclick: e => clockPanel(e.currentTarget) },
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
  // Tlon notifications open in Messages when they point at a DM or a channel
  if (desk === 'groups' && S.L.prefs.tlonInMessages !== false && typeof openConvo === 'function') {
    const w = y.wer || '', dm = w.match(/\/dm\/(~[a-z-]+|0v[0-9a-v.]+)/), ch = w.match(/\/channels\/(chat|diary|heap)\/(~[a-z-]+)\/([a-z0-9-]+)/);
    if (dm) return void openConvo(dm[1]);
    if (ch) return void openConvo(`${ch[1]}/${ch[2]}/${ch[3]}`);
  }
  const d = desk && S.byDesk[desk];
  const wer = y.wer || '';
  if (d && d.docket && d.docket.href) {
    const href = d.docket.href.replace(/\/$/, '');
    const url = wer.startsWith('/apps/') ? wer : href + (wer.startsWith('/') ? wer : '');
    if (url === href || !goIn(desk, url)) openApp(desk, { url: url === href ? undefined : url });
  } else if (wer.startsWith('/')) window.open(wer, '_blank', 'noopener');
}
function yarnRow(y, noIcon) {
  return h('div', { class: 'yarn', onclick: () => openYarn(y) },
    noIcon ? null : appIcon(y.rope && S.byDesk[y.rope.desk] ? y.rope.desk : 'sys:monitor', 'sm'),
    h('div', { class: 'grow' }, yarnText(y)),
    h('span', { class: 't' }, ago(y.time)),
    y.rope ? h('button', { class: 'wb rd', title: 'Mark read', onclick: e => { e.stopPropagation(); sawRope(y); } }, icon('check')) : null);
}
/* grouped by app: each group can be cleared or muted; DND silences banners */
function notifPanel(btn) {
  const p = S.L.prefs;
  const draw = () => {
    const groups = new Map();
    for (const y of S.hark.yarns) { const d = yarnDesk(y); if (!groups.has(d)) groups.set(d, []); groups.get(d).push(y); }
    const list = h('div', { class: 'plist' });
    if (!groups.size) list.append(h('div', { class: 'empty' }, 'Nothing new'));
    for (const [d, ys] of groups) {
      const a = appInfo(d), muted = isMuted(d);
      list.append(h('div', { class: 'ng' + (muted ? ' muted' : '') },
        h('div', { class: 'ngh' }, appIcon(a ? d : 'sys:monitor', 'sm'), h('span', { class: 'grow' }, a ? a.title : d || 'System'), h('span', { class: 'mono dim' }, ys.length),
          h('button', { class: 'wb', title: muted ? 'Unmute' : 'Mute banners and badges from this app', onclick: () => { p.muted = muted ? p.muted.filter(x => x !== d) : [...p.muted, d]; saveLayout(); renderTasks(); renderTray(); draw(); } }, icon(muted ? 'bell' : 'eyeoff')),
          h('button', { class: 'wb', title: 'Mark these read', onclick: () => { sawDesk(d); } }, icon('check'))),
        ys.slice(0, 12).map(y => yarnRow(y, true)),
        ys.length > 12 ? h('div', { class: 'faint mono', style: { padding: '2px 10px 6px', fontSize: '10px' } }, `+${ys.length - 12} more`) : null));
    }
    clear(el,
      h('div', { class: 'ph' }, h('span', { class: 'lbl grow' }, 'Notifications'), h('span', { class: 'badge z' }, S.hark.n),
        h('button', { class: 'btn' + (p.dnd ? ' pri' : ''), title: 'Do not disturb: no banners', onclick: () => { p.dnd = !p.dnd; saveLayout(); renderTray(); draw(); } }, icon('moon'), 'DND'),
        h('button', { class: 'btn', onclick: markRead, disabled: !S.hark.n }, 'Clear all')),
      list,
      h('div', { class: 'ph away' }, h('div', { class: 'grow dim' }, awayToggles(draw)),
        h('span', { class: 'dot ' + (CH.live ? 'ok' : 'warn'), title: CH.live ? 'Live' : 'Polling' })));
  };
  const el = h('div', { class: 'pop', id: 'notif' });
  draw();
  popUnder(btn, el);
  const off = on('hark', () => { if (popEl === el) draw(); else off(); });
}
/* kernel updates wait on these desks */
function otaPanel(btn) {
  const bl = S.desks.filter(d => d.blocked);
  const el = h('div', { class: 'pop', style: { width: '320px' } },
    h('div', { class: 'ph' }, icon('ota', 'warn'), h('span', { class: 'lbl grow' }, 'Kernel update waiting')),
    h('div', { class: 'pad dim', style: { fontSize: '11px' } }, 'A new kernel is ready but these apps haven\'t been updated for it yet. Suspend them to let the update through, or wait for their publishers.'),
    h('div', { class: 'plist' }, bl.length ? bl.map(d => h('div', { class: 'yarn' }, appIcon(d.desk, 'sm'), h('span', { class: 'grow' }, (appInfo(d.desk) || {}).title || d.desk, h('span', { class: 'faint mono' }, ' %' + d.desk)),
      h('button', { class: 'btn', onclick: () => { closePop(); inspect(d.desk); } }, 'Inspect'),
      h('button', { class: 'btn danger', onclick: async () => { if (await confirmAct(`Suspend %${d.desk}? Its data is kept and you can revive it later.`)) { closePop(); kiln('suspend', d.desk); } } }, 'Suspend'))) : h('div', { class: 'empty' }, 'Nothing blocked')));
  popUnder(btn, el);
}
function palsPanel(btn) {
  if (Date.now() - PALS.at > 60e3) checkPals();
  const draw = () => {
    const order = { online: 0, checking: 1, unknown: 2, offline: 3 };
    const ps = [...PALS.list].sort((a, b) => (order[PALS.st[a.ship] || 'unknown'] - order[PALS.st[b.ship] || 'unknown']) || a.ship.localeCompare(b.ship));
    clear(el,
      h('div', { class: 'ph' }, h('span', { class: 'lbl grow' }, 'Pals'), h('span', { class: 'mono dim' }, palsOnline() + ' / ' + PALS.list.length + ' online'),
        h('button', { class: 'wb', title: 'Check again', onclick: () => checkPals() }, icon('refresh'))),
      h('div', { class: 'plist' }, ps.length ? ps.map(pl => {
        const st = PALS.st[pl.ship] || 'unknown';
        return h('div', { class: 'yarn pal' },
          h('span', { class: 'dot ' + (st === 'online' ? 'ok' : st === 'offline' ? 'bad' : st === 'checking' ? 'warn' : ''), title: st }),
          h('span', { class: 'grow mono ell', title: pl.ship }, shortShip(pl.ship), pl.theirs ? h('span', { class: 'faint' }, ' · wants to be pals') : !pl.mutual ? h('span', { class: 'faint' }, ' · pending') : null),
          h('button', { class: 'wb', title: 'Say hi (|hi)', onclick: async e => { e.stopPropagation(); try { await post('/hi/' + pl.ship); toast('hi sent to ' + shortShip(pl.ship), 'ok'); } catch { toast('hi failed', 'bad'); } } }, icon('hand')),
          h('button', { class: 'wb', title: 'Browse their apps', onclick: () => { closePop(); openSys('center', { tab: 'get', ship: pl.ship }); } }, icon('store')),
          S.byDesk.id ? h('button', { class: 'wb', title: 'ID card', onclick: () => { closePop(); openSys('idcard', { ship: pl.ship }); } }, icon('idcard')) : null,
          S.byDesk.groups ? h('button', { class: 'wb', title: 'Message', onclick: () => { closePop(); openConvo(pl.ship); } }, icon('msg')) : null);
      }) : h('div', { class: 'empty' }, 'No pals yet')),
      S.byDesk.pals ? h('div', { class: 'ph', style: { borderTop: '1px solid var(--line)', borderBottom: 0 } }, h('button', { class: 'btn', onclick: () => { closePop(); openApp('pals'); } }, icon('users'), 'Open Pals')) : null);
  };
  const el = h('div', { class: 'pop', id: 'pals', style: { width: '300px' } });
  draw(); popUnder(btn, el);
  const off = on('pals', () => { if (popEl === el) draw(); else off(); });
}
async function markRead() {
  try { await post('/hark/seen'); S.hark = { yarns: [], n: 0 }; emit('hark'); setTimeout(loadHark, 1500); }
  catch { toast('Could not reach %hark', 'bad'); }
}
function ccPanel(btn) {
  const p = S.L.prefs;
  const tile = (ic, label, key) => h('div', { class: 'cct' + (p[key] ? ' on' : ''), onclick: () => { p[key] = !p[key]; applyPrefs(); saveLayout(); renderTray(); if (key === 'net') { emit('crypto'); emit('weather'); needData(); } ccPanel(btn); } }, icon(ic), h('span', null, label));
  const el = h('div', { class: 'pop', id: 'cc' },
    tile('grid', 'Widgets', 'widgets'),
    tile('refresh', 'Seconds', 'seconds'),
    tile('pulse', '24-hour', 'h24'),
    tile('layers', 'Motion', 'motion'),
    tile('sun', 'Light mode', 'light'),
    h('div', { class: 'cct wide' }, h('span', { class: 'lbl', style: { width: '62px' } }, 'Accent'),
      ACCENTS.map(c => h('span', { class: 'sw' + (SHUF.accent() === c ? ' on' : ''), style: { background: c }, onclick: () => { setAccent(c); applyPrefs(); saveLayout(); ccPanel(btn); } })),
      h('input', { type: 'color', class: 'accin', value: SHUF.accent(), title: 'Any colour', style: { width: '20px', height: '18px', border: 0, background: 'none', padding: 0, cursor: 'pointer' }, oninput: e => { setAccent(e.target.value); applyPrefs(); }, onchange: () => saveLayout() })),
    h('div', { class: 'cct wide' }, h('span', { class: 'lbl', style: { width: '62px' } }, 'Wall'),
      h('div', { class: 'seg grow' }, WALLS.map(wl => h('button', { class: p.wall === wl ? 'on' : '', onclick: () => { setWall(wl); ccPanel(btn); } }, wl)))),
    tile('moon', 'Do not disturb', 'dnd'),
    tile('bolt', 'Outside data', 'net'),
    h('div', { class: 'cct', onclick: () => { closePop(); widgetMenu(innerWidth / 2 - 100, 80); } }, icon('plus'), 'Add widget'),
    h('div', { class: 'cct', onclick: () => { closePop(); openSys('settings'); } }, icon('gear'), 'Settings'));
  popUnder(btn, el);
}
function clockPanel(btn) {
  let off = 0;
  const cal = h('div', { class: 'cal' });
  const go = n => { off = n; draw(); };
  const draw = () => {
    const now = new Date(), d = new Date(now.getFullYear(), now.getMonth() + off, 1);
    const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    clear(cal,
      h('div', { class: 'calh' },
        h('button', { class: 'btn ib', title: 'Previous month', onclick: () => go(off - 1) }, '‹'),
        h('button', { class: 'calm grow', title: 'Today', onclick: () => go(0) }, d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })),
        h('button', { class: 'btn ib', title: 'Next month', onclick: () => go(off + 1) }, '›')),
      h('div', { class: 'calg' },
        [...Array(7)].map((_, i) => h('span', { class: 'faint' }, new Date(2023, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'narrow' }))),
        [...Array(42)].map((_, i) => { // always six rows, so the panel doesn't jump
          const n = i - d.getDay() + 1, c = new Date(d.getFullYear(), d.getMonth(), n);
          return h('span', { class: n < 1 || n > days ? 'out' : !off && n === now.getDate() ? 'today' : '' }, c.getDate());
        })));
  };
  draw();
  const now = new Date(), p = S.L.prefs;
  const el = h('div', { class: 'pop', id: 'clkpop', style: { width: '270px' } },
    h('div', { class: 'pad' }, cal,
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
const setAccent = c => { const p = S.L.prefs; p.accent = c; if (p.wall === 'shuffle') p.wallTint = false; }; // choosing one yourself stops it following the pictures
function applyTheme(accent, light, quiet) {
  const rgb = light ? LOADER.ink(hexRgb(accent)) : hexRgb(accent), [hu, sa] = rgbHsl(rgb), st = document.documentElement.style;
  const ss = Math.min(sa, 100) * 0.28; // greys carry a little of the accent's hue
  st.setProperty('--acc', `rgb(${rgb.join(',')})`);
  st.setProperty('--acc-rgb', rgb.join(', '));
  st.setProperty('--text2', `hsl(${hu} ${Math.max(10, ss * .8)}% ${light ? 30 : 67}%)`);
  st.setProperty('--dim', `hsl(${hu} ${Math.max(12, ss)}% ${light ? 38 : 48}%)`);
  st.setProperty('--faint', `hsl(${hu} ${Math.max(12, ss)}% ${light ? 47 : 30}%)`);
  const m = $('meta[name=theme-color]'); if (m) m.content = light ? '#e9eef1' : '#000000';
  WALL.color(rgb, light);
  if (!quiet) tellWidgets({ vantage: 'theme', light: !!S.L.prefs.light, vars: themeVars() });
}
function applyPrefs() {
  const p = S.L.prefs, b = document.body;
  LOADER.tint(hexRgb(SHUF.accent()), p.motion !== false, p.light); // also puts .light on the page
  applyTheme(SHUF.accent(), !!p.light);
  paintWall();
  $('#widgets').style.display = p.widgets ? '' : 'none';
  renderTray();
  if (inMobile()) renderMobile();
  SHUF.tick();
}
const wallNow = () => { const w = S.L.prefs.wall; return w === 'shuffle' ? (SHUF.url() ? 'image' : 'isoline') : WALLS.includes(w) ? w : 'isoline'; };
function paintWall() {
  const p = S.L.prefs, b = document.body, wall = wallNow();
  WALLS.forEach(w => b.classList.remove('wall-' + w));
  b.classList.add('wall-' + wall);
  const pic = wall === 'image' && (p.wall === 'shuffle' ? SHUF.url() : p.wallUrl || (p.wallAt ? API + '/wall?v=' + p.wallAt : '')), dim = clamp(p.wallDim === undefined ? 45 : +p.wallDim, 0, 90) / 100, veil = p.light ? '233,238,241' : '0,0,0';
  $('#wall').style.backgroundImage = pic ? `linear-gradient(rgba(${veil},${dim}), rgba(${veil},${dim})), url("${pic.replace(/["\\\n]/g, encodeURIComponent)}")` : '';
  WALL.run(wall === 'isoline' && !FRAMED && !SAVER.on, p.motion !== false);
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
  // the user's order first, anything new after it. the phone's home page shares it
  const hp = homePref(), sorted = (as, ks) => { const at = a => { const i = ks.indexOf(a.key); return i < 0 ? 1e6 : i; }; return as.sort((a, b) => at(a) - at(b)); };
  const sys = sorted(Object.keys(SYS).map(k => appInfo('sys:' + k)), hp.system);
  const apps = sorted(S.desks.filter(launchable).map(d => appInfo(d.desk)), hp.apps);
  // hidden apps stay findable by search
  const off = S.desks.filter(d => d.docket && d.zest !== 'live').map(d => appInfo(d.desk));
  return { sys, apps, off };
}
const redrawApps = () => { if (LAUNCH) LAUNCH.draw(); if (inMobile()) renderMobile(); if (DIR) DIR.draw(); };
/* folders: 'dir:<id>' in a section's order, and hp.dirs[id] = { sec, name, keys }.
   → the section's tiles, with foldered apps tucked away */
function withDirs(sec, as) {
  const hp = homePref(), by = new Map(as.map(a => [a.key, a])), hid = new Set(), at = k => { const i = hp[sec].indexOf(k); return i < 0 ? 1e6 : i; };
  const ds = Object.entries(hp.dirs).filter(([, d]) => d.sec === sec).map(([id, d]) => ({ key: 'dir:' + id, dir: id, sec, title: d.name, apps: d.keys.map(k => by.get(k)).filter(Boolean) })).filter(d => d.apps.length);
  ds.forEach(d => d.apps.forEach(a => hid.add(a.key)));
  return [...as.filter(a => !hid.has(a.key)), ...ds].sort((a, b) => at(a.key) - at(b.key));
}
const secApps = sec => { const l = launchItems(); return sec === 'apps' ? l.apps : l.sys; };
function settle(sec) { const hp = homePref(); hp[sec] = [...new Set([...hp[sec], ...withDirs(sec, secApps(sec)).map(a => a.key)])]; return hp; } // every tile gets a written-down place
function intoDir(sec, key, onto) {
  const hp = settle(sec), o = hp[sec];
  if (onto.startsWith('dir:')) hp.dirs[onto.slice(4)].keys.push(key);
  else {
    const id = rid(); hp.dirs[id] = { sec, name: 'Folder', keys: [onto, key] };
    o[o.indexOf(onto)] = 'dir:' + id;
  }
  hp[sec] = o.filter(k => k !== key && k !== onto || k === onto && k.startsWith('dir:'));
  saveLayout(); redrawApps();
}
function outOfDir(id, ...keys) { // back next to the folder; a folder of one is no folder
  const d = homePref().dirs[id]; if (!d) return;
  const hp = settle(d.sec), o = hp[d.sec].filter(k => !d.keys.includes(k)), at = o.indexOf('dir:' + id);
  d.keys = d.keys.filter(k => !keys.includes(k));
  if (d.keys.length < 2) { keys = [...d.keys, ...keys]; delete hp.dirs[id]; o.splice(at, 1, ...keys); if (DIR && DIR.id === id) closeDir(); }
  else o.splice(at + 1, 0, ...keys);
  hp[d.sec] = o; saveLayout(); redrawApps();
}
let DIR = null;
function closeDir() { if (DIR) { DIR.el.remove(); DIR = null; } }
function openDir(id, name) {
  closeDir(); closePop();
  const inp = h('input', { class: 'dname', spellcheck: 'false', maxLength: 40, onchange: () => { const d = homePref().dirs[id]; if (d) { d.name = inp.value.trim() || 'Folder'; saveLayout(); redrawApps(); } }, onkeydown: e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') { inp.blur(); if (e.key === 'Escape') closeDir(); } } });
  const grid = h('div', { class: 'lgrid', 'data-dir': id }), box = h('div', { class: 'dbox' }, inp, grid);
  const el = h('div', { id: 'dir', onclick: e => { if (e.target === el) closeDir(); } }, box);
  const draw = () => {
    const d = homePref().dirs[id]; if (!d) return closeDir();
    if (document.activeElement !== inp) inp.value = d.name;
    const t = withDirs(d.sec, secApps(d.sec).filter(a => !S.L.prefs.hidden.includes(a.desk))).find(x => x.dir === id);
    if (!t) return closeDir();
    clear(grid, t.apps.map(a => h('button', { class: 'lt', title: a.title, 'data-k': a.key, onclick: () => openApp(a.key), oncontextmenu: e => { e.preventDefault(); tileMenu(a, e.clientX, e.clientY, id); } }, appIcon(a.key, 'big'), h('span', { class: 'n' }, a.title), badge(a))));
  };
  DIR = { id, el, draw };
  $('#work').append(el); draw(); sortable(box);
  if (name) { inp.focus(); inp.select(); }
}
const badge = a => { const n = UNREAD[a.key]; return n ? h('span', { class: 'nb' }, n > 99 ? '99+' : n) : a.desk && isUpdated(a.desk) ? h('span', { class: 'ud', title: 'Updated' }) : null; };
function dirTile(d, act) {
  const n = d.apps.reduce((t, a) => t + (UNREAD[a.key] || 0), 0);
  return h('button', { class: 'lt', title: d.title, 'data-k': d.key, onclick: act || (() => openDir(d.dir)),
    oncontextmenu: e => { e.preventDefault(); if (HOME.edit) return; menu(e.clientX, e.clientY, [{ head: d.title }, { label: 'Open', on: () => openDir(d.dir) }, { label: 'Rename', icon: 'edit', on: () => openDir(d.dir, true) }, { label: 'Ungroup', icon: 'x', on: () => outOfDir(d.dir, ...homePref().dirs[d.dir].keys) }]); } },
    h('span', { class: 'ai big dirp' }, d.apps.slice(0, 4).map(a => appIcon(a.key, 'sm'))), h('span', { class: 'n' }, d.title), n ? h('span', { class: 'nb' }, n > 99 ? '99+' : n) : null);
}
/* keys: the tiles on screen in their new order. ones not on screen (hidden, suspended) keep their place */
function saveOrder(sec, keys) {
  const hp = homePref(), on = new Set(keys), all = withDirs(sec, secApps(sec)).map(a => a.key);
  let i = 0;
  hp[sec] = [...new Set([...hp[sec], ...all])].map(k => on.has(k) ? keys[i++] : k);
  saveLayout(); redrawApps();
}
function resetOrder(...secs) {
  const hp = homePref(), was = secs.map(k => hp[k]);
  if (!was.some(o => o.length)) return;
  const put = f => { const p = homePref(); secs.forEach((k, i) => { p[k] = f(i); }); saveLayout(); redrawApps(); };
  put(i => Object.keys(hp.dirs).filter(id => hp.dirs[id].sec === secs[i]).map(id => 'dir:' + id)); // folders first
  richToast('sys:settings', 'Back to the default order', () => put(i => was[i]), 'Undo');
}
/* drag tiles to reorder them, inside their own .lgrid[data-sec]. rest one between others and
   they make room; drop it right on another and they share a folder; drop it outside an open
   folder (.lgrid[data-dir]) and it leaves. a mouse just drags; a finger
   holds first (which opens the tile's menu), then moves, so a plain swipe still scrolls.
   tiles move by css order: the one under the finger must stay in the document */
let dropBack = null; // while a tile is in the air: puts it back
function sortable(root) {
  let P = null;
  const still = () => !S.L.prefs.motion || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pos = t => [t.offsetLeft - P.grid.offsetLeft, t.offsetTop - P.grid.offsetTop];
  const start = () => {
    closePop();
    const r = P.el.getBoundingClientRect();
    dropBack = () => end(false);
    P.on = true; P.dx = P.x - r.left; P.dy = P.y - r.top; P.w = r.width; P.ht = r.height; P.next = -1; P.into = null;
    P.was = [...P.grid.children]; P.now = [...P.was];
    P.ghost = P.el.cloneNode(true); P.ghost.classList.add('ghost');
    Object.assign(P.ghost.style, { width: r.width + 'px', height: r.height + 'px' });
    document.body.append(P.ghost); P.el.classList.add('lift'); document.body.classList.add('drag-on');
    clearTimeout(HOLD.t); HOLD.on = true; // nothing redraws until the drop
    const roll = () => {
      if (!P || !P.on) return;
      const b = root.getBoundingClientRect(), v = P.cy < b.top + 40 ? -7 : P.cy > b.bottom - 40 ? 7 : 0, at = root.scrollTop;
      if (v) { root.scrollTop += v; if (root.scrollTop !== at) step(); }
      P.raf = requestAnimationFrame(roll);
    };
    P.raf = requestAnimationFrame(roll);
  };
  const step = () => {
    P.ghost.style.transform = `translate(${P.cx - P.dx}px, ${P.cy - P.dy}px) scale(1.08)`;
    // where the tile's middle is, not the finger's
    const g = P.grid.getBoundingClientRect(), x = P.cx - P.dx + P.w / 2 - g.left, y = P.cy - P.dy + P.ht / 2 - g.top, dir = P.grid.dataset.dir;
    aim(null); clearTimeout(P.wait); P.next = -1;
    P.out = !!dir && !inside(P.cx, P.cy, root);
    if (P.out) return;
    if (x < -40 || y < -40 || x > g.width + 40 || y > g.height + 40) return;
    const old = P.now.map(pos);
    let best = 0, bd = Infinity;
    P.now.forEach((t, i) => { const d = Math.hypot(old[i][0] + t.offsetWidth / 2 - x, old[i][1] + t.offsetHeight / 2 - y); if (d < bd) { bd = d; best = i; } });
    if (P.now[best] === P.el) return;
    if (!dir && bd < 20 && !P.el.dataset.k.startsWith('dir:')) return aim(P.now[best]);
    P.next = best; P.wait = setTimeout(() => { if (P && P.on) shift(); }, 260);
  };
  const inside = (x, y, e) => { const b = e.getBoundingClientRect(); return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom; };
  const aim = t => { if (P.into === t) return; if (P.into) P.into.classList.remove('into'); P.into = t; if (t) t.classList.add('into'); };
  const shift = () => {
    const best = P.next; P.next = -1;
    if (best < 0) return;
    const old = P.now.map(pos), from = P.now.indexOf(P.el);
    const before = new Map(P.now.map((t, i) => [t, old[i]]));
    P.now.splice(best, 0, P.now.splice(from, 1)[0]);
    P.now.forEach((t, i) => { t.style.order = i; });
    if (!still()) for (const t of P.now) {
      const [ox, oy] = before.get(t), [nx, ny] = pos(t);
      if (t !== P.el && (ox !== nx || oy !== ny)) t.animate([{ transform: `translate(${ox - nx}px, ${oy - ny}px)` }, { transform: 'none' }], { duration: 150, easing: 'ease-out' });
    }
  };
  const end = keep => {
    if (P.on) { clearTimeout(P.wait); if (keep) shift(); }
    const p = P, into = p.into; if (into) aim(null);
    P = null;
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel);
    if (!p.on) return;
    dropBack = null;
    cancelAnimationFrame(p.raf); p.ghost.remove(); p.el.classList.remove('lift'); document.body.classList.remove('drag-on');
    p.was.forEach(t => { t.style.order = ''; });
    LP.eat = true; setTimeout(() => { LP.eat = false; }, 60); // the click that ends a drag opens nothing
    const { sec, dir } = p.grid.dataset, k = p.el.dataset.k;
    if (!keep || !p.el.isConnected);
    else if (into) intoDir(sec, k, into.dataset.k);
    else if (p.out) outOfDir(dir, k);
    else if (p.now.some((t, i) => t !== p.was[i])) {
      const ks = p.now.map(t => t.dataset.k);
      if (!dir) saveOrder(sec, ks);
      else { const d = homePref().dirs[dir], on = new Set(ks); let i = 0; d.keys = d.keys.map(x => on.has(x) ? ks[i++] : x); saveLayout(); redrawApps(); }
    }
    letGo();
  };
  const move = e => {
    if (e.pointerId !== P.id) return;
    if (!P.el.isConnected || (!P.touch && !e.buttons)) return end(false);
    const far = Math.hypot(e.clientX - P.x, e.clientY - P.y);
    if (!P.on) {
      if (P.touch && !LP.eat) { if (far > 10) end(false); return; } // a scroll
      if (far < (P.touch ? 10 : 5)) return;
      start();
    }
    P.cx = e.clientX; P.cy = e.clientY; step();
  };
  const up = e => { if (e.pointerId === P.id) end(true); };
  const cancel = e => { if (e.pointerId === P.id) end(false); };
  root.addEventListener('pointerdown', e => {
    if (P || !e.isPrimary || e.button) return;
    const el = e.target.closest('.lt[data-k]');
    if (!el || (el.parentElement.children.length < 2 && !el.parentElement.dataset.dir)) return;
    P = { el, grid: el.parentElement, id: e.pointerId, touch: e.pointerType === 'touch', x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel);
  });
  // once held, the finger moves the tile and not the page
  root.addEventListener('touchmove', e => { if (P && (P.on || LP.eat) && e.cancelable) e.preventDefault(); }, { passive: false });
}
function toggleList(key, v) {
  const p = S.L.prefs; p[key] = p[key].includes(v) ? p[key].filter(x => x !== v) : [...p[key], v]; saveLayout(); if (inMobile()) renderMobile();
}
/* what's inside apps: those with "search" in their vantage.json are asked too */
const FOUND = { q: '', by: [], t: 0 };
function seek(q) {
  clearTimeout(FOUND.t); const from = Object.entries(S.search || {}).filter(([d]) => S.byDesk[d] && launchable(S.byDesk[d]));
  if (q.length < 2 || q.startsWith('~') || !from.length) return;
  FOUND.t = setTimeout(async () => {
    const by = await Promise.all(from.map(async ([desk, path]) => {
      try {
        const r = await fetch(path + (path.includes('?') ? '&' : '?') + 'q=' + encodeURIComponent(q), { credentials: 'include', signal: AbortSignal.timeout(6000) });
        const xs = r.ok && !r.redirected ? await r.json() : [];
        return [desk, (Array.isArray(xs) ? xs : []).filter(x => x && typeof x.title === 'string' && isLocal(x.url)).slice(0, 8).map(x => ({ title: str(x.title, 200), sub: str(x.sub, 200), url: x.url }))];
      } catch { return [desk, []]; }
    }));
    if (!LAUNCH || LAUNCH.inp.value.trim().toLowerCase() !== q) return;
    FOUND.q = q; FOUND.by = by.filter(x => x[1].length); LAUNCH.draw();
  }, 160);
}
function openLauncher() {
  FOUND.q = '';
  if (LAUNCH) return closeLauncher();
  closePop();
  const inp = h('input', { placeholder: 'Search apps and what’s in them, or ~ship to browse its apps', spellcheck: 'false', autocomplete: 'off' });
  const body = h('div', { class: 'lb' });
  const scrim = h('div', { id: 'scrim', onclick: closeLauncher });
  const el = h('div', { id: 'launch' }, h('div', { class: 'q' }, icon('search'), inp, h('span', { class: 'lbl' }, S.desks.filter(launchable).length + ' apps'), h('button', { class: 'wb lx', title: 'Close', onclick: closeLauncher }, icon('x'))), body);
  $('#work').append(scrim, el);
  $('#start').classList.add('on');
  LAUNCH = { el, scrim, inp, body, sel: 0, flat: [] };
  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    const { sys, apps, off } = launchItems();
    const hid = a => a.desk && S.L.prefs.hidden.includes(a.desk);
    const match = a => q ? a.title.toLowerCase().includes(q) || (a.desk || a.sys).includes(q) : !hid(a);
    const tile = (a, sec) => {
      const t = h('button', {
        class: 'lt' + (a.d && !a.live ? ' off' : ''), title: a.title, 'data-k': sec && !q ? a.key : null,
        onclick: () => openApp(a.key),
        oncontextmenu: e => { e.preventDefault(); tileMenu(a, e.clientX, e.clientY); },
      }, appIcon(a.key, 'big'), h('span', { class: 'n' }, a.title), a.desk ? h('span', { class: 'd' }, '%' + a.desk) : null,
        badge(a));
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
      if (rec.length) body.append(h('div', { class: 'lsec lbl' }, 'Recent'), h('div', { class: 'lgrid' }, rec.map(a => tile(a))));
    }
    const grid = (as, sec) => q ? as.map(a => tile(a)) : withDirs(sec, as).map(a => { if (!a.dir) return tile(a, sec); const t = dirTile(a); LAUNCH.flat.push({ el: t, go: () => openDir(a.dir) }); return t; });
    const A = apps.filter(match), Y = sys.filter(match), O = off.filter(match);
    if (A.length) body.append(h('div', { class: 'lsec lbl' }, 'Apps'), h('div', { class: 'lgrid', 'data-sec': 'apps' }, grid(A, 'apps')));
    if (Y.length) body.append(h('div', { class: 'lsec lbl' }, 'System'), h('div', { class: 'lgrid', 'data-sec': 'system' }, grid(Y, 'system')));
    if (O.length) body.append(h('div', { class: 'lsec lbl' }, 'Suspended'), h('div', { class: 'lgrid' }, O.map(a => {
      const t = tile(a); t.onclick = () => inspect(a.desk); return t;
    })));
    if (FOUND.q === q) for (const [desk, xs] of FOUND.by) {
      body.append(h('div', { class: 'lsec lbl' }, (appInfo(desk) || { title: desk }).title));
      for (const x of xs) {
        const go = () => { closeLauncher(); openAt(desk, x.url); };
        const r = h('button', { class: 'lrow', onclick: go }, appIcon(desk, 'sm'), h('span', { class: 'ell' }, x.title), h('span', { class: 'dim ell grow' }, x.sub));
        LAUNCH.flat.push({ el: r, go }); body.append(r);
      }
    } else seek(q);
    const nh = S.L.prefs.hidden.filter(k => S.byDesk[k]).length;
    if (!q && nh) body.append(h('div', { class: 'faint mono', style: { padding: '10px 4px 0', fontSize: '10px' } }, `${nh} hidden · search to find them`));
    if (!body.children.length) body.append(h('div', { class: 'empty' }, q.length > 1 && FOUND.q !== q && Object.keys(S.search || {}).length ? 'Searching' : 'No matches'));
    LAUNCH.sel = clamp(LAUNCH.sel, 0, LAUNCH.flat.length - 1);
    LAUNCH.flat.forEach((f, i) => f.el.classList.toggle('sel', i === LAUNCH.sel && !!q));
  };
  LAUNCH.draw = draw; sortable(body);
  inp.addEventListener('input', () => { LAUNCH.sel = 0; draw(); });
  inp.addEventListener('keydown', e => {
    if (!LAUNCH) return; // Escape already closed it
    const f = LAUNCH.flat; if (!f.length) return;
    const cols = Math.max(1, Math.floor(body.clientWidth / 100));
    const mv = d => { e.preventDefault(); LAUNCH.sel = clamp(LAUNCH.sel + d, 0, f.length - 1); f.forEach((x, i) => x.el.classList.toggle('sel', i === LAUNCH.sel)); f[LAUNCH.sel].el.scrollIntoView({ block: 'nearest' }); };
    if (e.key === 'ArrowRight') mv(1); else if (e.key === 'ArrowLeft') mv(-1);
    else if (e.key === 'ArrowDown') mv(cols); else if (e.key === 'ArrowUp') mv(-cols);
    else if (e.key === 'Enter') { e.preventDefault(); f[LAUNCH.sel].go(); }
  });
  draw();
  if (TOUCH.matches) inp.focus(); // iOS opens the keyboard only from inside the tap
  else setTimeout(() => inp.focus());
}
function closeLauncher() {
  closeDir();
  if (!LAUNCH) return;
  LAUNCH.el.remove(); LAUNCH.scrim.remove(); LAUNCH = null;
  const s = $('#start'); if (s) s.classList.remove('on');
}
function tileMenu(a, x, y, dir) {
  menu(x, y, [
    { head: a.title },
    { label: 'Open', on: () => openApp(a.key) },
    a.desk ? { label: 'New window', icon: 'plus', on: () => openApp(a.key, { fresh: true }) } : null,
    a.desk ? { label: 'Open in new tab', icon: 'pop', on: () => window.open(a.href, '_blank', 'noopener') } : null,
    a.desk ? { label: 'Inspect', icon: 'info', on: () => { closeLauncher(); inspect(a.desk); } } : null,
    { label: isPinned(a.key) ? 'Unpin from taskbar' : 'Pin to taskbar', icon: 'pin', on: () => { togglePin(a.key); LAUNCH && LAUNCH.draw(); } },
    a.desk && isUpdated(a.desk) ? { label: 'What changed', icon: 'bolt', on: () => { closeLauncher(); markSeen(a.desk); whatChanged(a.desk); } } : null,
    a.desk ? { label: S.L.prefs.hidden.includes(a.desk) ? 'Show in launcher' : 'Hide from launcher', icon: 'eyeoff', on: () => { toggleList('hidden', a.desk); LAUNCH && LAUNCH.draw(); } } : null,
    dir ? { label: 'Take out of folder', icon: 'up', on: () => outOfDir(dir, a.key) } : homePref()[a.sys ? 'system' : 'apps'].length ? { label: a.sys ? 'Default order' : 'Sort A–Z', icon: 'grid', on: () => resetOrder(a.sys ? 'system' : 'apps') } : null,
    { label: (S.L.prefs.autostart.includes(a.key) ? '✓ ' : '') + 'Open at login', icon: 'power', on: () => toggleList('autostart', a.key) },
  ]);
}
function globalKeys(e) {
  if (SAVER.on) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'k') { e.preventDefault(); openLauncher(); return; }
  if (e.key === 'Escape') { if (dropBack) dropBack(); else if (popEl) closePop(); else if (DIR) closeDir(); else if (LAUNCH) closeLauncher(); return; }
  if (e.altKey && e.shiftKey && WM.focus) {
    const w = WM.focus, m = { arrowleft: 'l', arrowright: 'r', arrowup: 'max', arrowdown: 'normal' }[k];
    if (m) { e.preventDefault(); snapTo(w, m); }
    if (k === 'w') { e.preventDefault(); closeWin(w); }
    if (k === 'm') { e.preventDefault(); minimize(w); }
  }
}
addEventListener('keydown', globalKeys, true);

/* ================= screensaver =================
   an app draws it ("screensaver" in its vantage.json); we decide when. anything you do
   ends it, and does nothing else: the key or click never reaches what's underneath */
const SAVER = (() => {
  let last = Date.now(), el = null, t0 = 0, at = null, was = null, going = false;
  const EVS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'], docs = new Set();
  // %drift from before it had a vantage.json works too
  const all = () => [...new Set([...Object.keys(S.savers || {}), 'drift'])].filter(d => S.byDesk[d] && S.byDesk[d].zest === 'live' && S.byDesk[d].docket);
  const app = () => { const a = all(), p = S.L.prefs.saverApp; return a.includes(p) ? p : a.includes('drift') ? 'drift' : a[0]; };
  const mins = () => +S.L.prefs.saver || 0; // off until they pick a time
  function acted(e) {
    if (!e.isTrusted) return;
    if (!el) { last = Date.now(); return; }
    if (e.type === 'pointermove') { // a nudge of the desk isn't someone coming back
      if (Date.now() - t0 < 800 || !at) { at = [e.screenX, e.screenY]; return; }
      if (Math.hypot(e.screenX - at[0], e.screenY - at[1]) < 8) return;
    } else { if (e.cancelable) e.preventDefault(); e.stopImmediatePropagation(); }
    last = Date.now(); stop();
  }
  function watch(doc) { if (docs.has(doc)) return; for (const d of docs) if (!d.defaultView) docs.delete(d); docs.add(doc); for (const ev of EVS) doc.addEventListener(ev, acted, { capture: true, passive: false }); }
  /* watching something, or in an app we can't see into */
  const busy = () => {
    if (document.fullscreenElement) return true;
    for (const d of docs) try { if (d.defaultView && (d.fullscreenElement || [...d.querySelectorAll('video')].some(v => !v.paused && !v.ended && !v.muted))) return true; } catch { }
    const f = document.activeElement; if (f && f.tagName === 'IFRAME') try { return !f.contentDocument; } catch { return true; }
    return false;
  };
  function start() { // fills vantage's own page, never the whole monitor
    const d = app(), url = (S.savers || {})[d] || (d && '/apps/drift?saver=1'); if (el || !d) return;
    closePop(); closeLauncher(); was = document.activeElement; t0 = Date.now(); at = null; going = false;
    const fr = h('iframe', { src: url, tabindex: -1, title: 'Screensaver' }), me = el = h('div', { id: 'saver', tabindex: -1 }, fr);
    fr.addEventListener('load', () => { let ok = false; try { ok = fr.contentWindow.location.pathname === new URL(url, location.origin).pathname; } catch { } if (ok) me.classList.add('on'); else if (el === me) stop(); }); // the login page, say
    document.body.append(el); el.focus({ preventScroll: true });
    setTimeout(() => { if (el === me) WALL.run(false, false); }, 1500); // nobody can see it
  }
  function stop() {
    if (!el || going) return; going = true; const me = el, back = was;
    me.classList.remove('on'); me.classList.add('out'); WALL.run(wallNow() === 'isoline' && !FRAMED, S.L.prefs.motion !== false);
    setTimeout(() => { me.remove(); if (el === me) el = null; if (back && back.isConnected && back !== document.body) back.focus({ preventScroll: true }); }, 450); // still there to catch the click
  }
  watch(document);
  setInterval(() => {
    if (!S.L || !S.desks.length || el || FRAMED || inMobile()) return;
    const away = Date.now() - last, m = mins();
    if (!m || document.hidden || away < m * 60e3 || busy()) return;
    start();
  }, 1000);
  document.addEventListener('visibilitychange', () => { last = Date.now(); });
  return { all, app, mins, start, stop, watch, get on() { return !!el; }, idle(ms) { last = Date.now() - ms; } };
})();
/* they want a screensaver, and there's no app to draw one */
function askSaver() {
  const old = S.byDesk.drift, scrim = h('div', { class: 'askv', onclick: e => { if (e.target === scrim) shut(); } });
  const shut = () => scrim.remove(), ready = () => richToast('drift', 'Drift is ready', () => SAVER.start(), 'Try it', 15000);
  const get = async () => {
    shut();
    if (!old) return install('~nosfyl', 'drift', ready);
    try { await post('/kiln/revive/drift'); } catch { return toast('Could not start %drift', 'bad'); }
    for (let i = 0; i < 10 && !SAVER.app(); i++) { await new Promise(r => setTimeout(r, 1500)); await loadDesks(); } if (SAVER.app()) ready();
  };
  const yes = h('button', { class: 'btn pri', onclick: get }, old ? 'Turn on' : 'Install');
  add(scrim, h('div', { class: 'askb', role: 'dialog', 'aria-label': 'Screensaver' }, icon('moon', 'acc'), h('b', null, 'Add a screensaver?'),
    h('p', { class: 'dim' }, old ? 'Drift is suspended on your ship. Turn it back on to see it when you’re away.' : 'Drift is a small app from ~nosfyl: starfields, nebulas and sigils when you’re away.'),
    h('div', { class: 'row' }, h('button', { class: 'btn', onclick: shut }, 'Cancel'), yes)));
  document.body.append(scrim); scrim.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); shut(); } }); yes.focus();
}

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
      add(b, ys.length ? h('div', { class: 'wlist' }, ys.map(y => yarnRow(y))) : h('div', { class: 'empty', style: { padding: '12px' } }, 'Nothing new'));
    },
    menu: () => [{ label: 'Mark all read', on: markRead }],
  },
  crypto: {
    title: 'Markets', w: 250, on: ['crypto'],
    net: true,
    render(b) {
      if (!S.L.prefs.net) return add(b, netAsk());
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
    net: true,
    render(b) {
      if (!S.L.prefs.net) return add(b, netAsk());
      const wx = S.weather, loc = S.L.weather;
      if (!loc) return add(b, h('div', { class: 'empty', style: { padding: '12px' } }, h('button', { class: 'btn', onclick: () => openSys('settings', { sec: 'weather' }) }, 'Set a location')));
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
  // ~paldev's %verse draws today's verse on a cream card: same words, our colours
  verse: {
    title: 'Verse', w: 270, on: ['verse'], desk: 'verse',
    render(b) {
      const v = S.verse; loadVerse();
      if (!v || !v.text) return add(b, h('div', { class: 'empty', style: { padding: '12px' } }, v ? 'Unavailable' : 'Loading'));
      add(b, h('button', { class: 'vcard', title: 'Commentary', onclick: () => window.open('/verse/study', '_blank', 'noopener') },
        h('span', { class: 'vt', style: { fontSize: v.text.length < 120 ? '17px' : v.text.length < 180 ? '15px' : v.text.length < 300 ? '13.5px' : '12px' } }, v.text), h('span', { class: 'vr' }, v.ref)));
    },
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
/* ---- widgets from other apps (docs/WIDGETS.md) ----
   a desk's vantage.json lists them; each is a page in a frame, or a json url we draw */
S.widgets = null; // desk -> checked widgets, once loaded
const isLocal = u => typeof u === 'string' && /^\/(?![\/\\])/.test(u);
let widgetsFor = '';
async function loadAppWidgets(force) {
  const key = S.desks.map(d => d.desk + d.hash + d.zest).join();
  if (!force && key === widgetsFor) return;
  let raw;
  try { raw = await api('/widgets'); } catch { if (!S.widgets) S.widgets = {}; return; }
  widgetsFor = key;
  const out = {}; S.links = {}; S.search = {}; S.savers = {};
  for (const [desk, m] of Object.entries(raw || {})) {
    if (m && m.links === true) S.links[desk] = true;
    if (m && isLocal(m.search)) S.search[desk] = m.search;
    if (m && isLocal(m.screensaver)) S.savers[desk] = m.screensaver;
    const ok = (Array.isArray(m && m.widgets) ? m.widgets : []).slice(0, 12).filter(x => {
      const good = x && /^[a-z0-9-]+$/i.test(x.id || '') && typeof x.title === 'string' && x.title && (isLocal(x.url) || isLocal(x.data));
      if (!good) console.warn(`%${desk} vantage.json: skipped a widget (needs an id, a title, and a local url or data path)`, x);
      return good;
    });
    if (ok.length) out[desk] = ok;
  }
  const changed = JSON.stringify(out) !== JSON.stringify(S.widgets);
  S.widgets = out;
  if (changed) renderWidgets();
}
function openAt(desk, url) { // the app's own window if it has one, moved to url
  if (!isLocal(url) || goIn(desk, url)) return;
  const ex = [...WM.wins.values()].filter(w => w.kind === 'app' && w.desk === desk).sort((a, b) => b.z - a.z)[0];
  if (!ex) return openApp(desk, { url });
  ex.frame.src = url; focusWin(ex);
}
/* ---- apps that talk to us (docs/APPS.md) ----
   a window's app says hello; then it can tell us what's playing, share things, and
   move to another page of itself without being reloaded */
const MEDIA = { w: null }; // the window whose music the tray controls
const appWin = src => [...WM.wins.values()].find(w => w.frame && w.frame.contentWindow === src);
const tellApp = (w, m) => w.frame.contentWindow.postMessage(m, location.origin);
function goIn(desk, path) {
  const w = [...WM.wins.values()].filter(w => w.desk === desk && w.can && w.can.includes('go')).sort((a, b) => (b === MEDIA.w) - (a === MEDIA.w) || b.z - a.z)[0];
  if (!w) return null;
  tellApp(w, { vantage: 'go', path }); focusWin(w); markSeen(desk); return w;
}
const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
function setMedia(w, m) {
  const t = m && typeof m === 'object' ? { title: str(m.title, 200), by: str(m.by, 200), art: /^(https?:\/\/|\/(?![\/\\]))/.test(m.art) ? m.art : '', path: isLocal(m.path) ? m.path : '', playing: !!m.playing, at: +m.at || 0, len: +m.len || 0, prev: !!m.prev, next: !!m.next, t0: Date.now() } : null;
  const was = w.media; w.media = t;
  if (t && t.playing) { // one song at a time
    for (const o of WM.wins.values()) if (o !== w && o.media && o.media.playing) tellApp(o, { vantage: 'media', do: 'pause' });
    MEDIA.w = w;
  } else if (t && (!MEDIA.w || !MEDIA.w.media)) MEDIA.w = w;
  else if (!t && MEDIA.w === w) MEDIA.w = [...WM.wins.values()].find(o => o.media) || null;
  if (was || t) emit('media');
}
function dropApp(w) { w.can = null; if (w.media) setMedia(w, null); }
const mediaDo = (act, at) => { const w = MEDIA.w; if (w && w.can) tellApp(w, { vantage: 'media', do: act, at }); };
function mediaTray() {
  const m = MEDIA.w && MEDIA.w.media; if (!m) return null;
  return [inMobile() ? null : h('button', { class: 'hb', id: 'npplay', title: m.playing ? 'Pause' : 'Play', onclick: () => mediaDo(m.playing ? 'pause' : 'play') }, icon(m.playing ? 'pause' : 'play', 'acc')),
    h('button', { class: 'hb', id: 'npbtn', title: 'Now playing', onclick: e => mediaPanel(e.currentTarget) }, inMobile() ? icon(m.playing ? 'pause' : 'play', 'acc') : h('span', { class: 'ell' }, m.title))];
}
function mediaPanel(btn) {
  const el = h('div', { class: 'pop np' }), mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  let bar, time, held = false;
  const at = m => Math.min(m.len || 1e9, m.at + (m.playing ? (Date.now() - m.t0) / 1000 : 0));
  const tick = () => { const m = MEDIA.w && MEDIA.w.media; if (!m || !bar || held) return; bar.value = at(m); time.textContent = `${mm(at(m))} / ${mm(m.len)}`; };
  const draw = () => {
    const w = MEDIA.w, m = w && w.media; if (!m) return closePop();
    bar = h('input', { type: 'range', min: 0, max: Math.max(1, m.len), step: 0.1, 'aria-label': 'Seek', onpointerdown: () => { held = true; }, oninput: () => { time.textContent = `${mm(+bar.value)} / ${mm(m.len)}`; }, onchange: () => { held = false; m.at = +bar.value; m.t0 = Date.now(); mediaDo('seek', +bar.value); } });
    time = h('span', { class: 'mono dim' });
    clear(el, h('button', { class: 'nptop', title: 'Open', onclick: () => { closePop(); if (m.path) tellApp(w, { vantage: 'go', path: m.path }); focusWin(w); } },
      m.art ? h('img', { src: m.art, alt: '', referrerpolicy: 'no-referrer' }) : appIcon(w.desk, 'big'), h('span', { class: 'grow' }, h('b', { class: 'ell' }, m.title), h('span', { class: 'dim ell' }, m.by))),
      bar, h('div', { class: 'row' }, time, h('span', { class: 'grow' }),
        h('button', { class: 'wb', title: 'Previous', disabled: !m.prev, onclick: () => mediaDo('prev') }, icon('prev')),
        h('button', { class: 'wb', id: 'nptog', title: m.playing ? 'Pause' : 'Play', onclick: () => mediaDo(m.playing ? 'pause' : 'play') }, icon(m.playing ? 'pause' : 'play')),
        h('button', { class: 'wb', title: 'Next', disabled: !m.next, onclick: () => mediaDo('next') }, icon('next'))));
    tick();
  };
  draw(); popUnder(btn, el);
  const off = on('media', () => { if (popEl === el) { if (!held) draw(); } else off(); });
  const t = setInterval(() => { if (popEl === el) tick(); else { clearInterval(t); off(); } }, 500);
}
on('media', () => renderTray());
/* a link into an app whose addresses mean the same on every ship ("links" in its
   vantage.json) opens in our own copy of it */
function linkHome(url) {
  try {
    const u = new URL(url), m = u.pathname.match(/^\/apps\/([a-z0-9-]+)\/~[a-z-]+(\/|$)/), d = m && S.byDesk[m[1]];
    if (!/^https?:$/.test(u.protocol) || !d || !launchable(d) || !(S.links || {})[m[1]]) return null;
    return { desk: m[1], path: u.pathname };
  } catch { return null; }
}
document.addEventListener('click', e => { // in Messages, mostly
  const a = e.target.closest && e.target.closest('a[target="_blank"]'), to = a && !e.ctrlKey && !e.metaKey && !e.shiftKey && linkHome(a.href);
  if (to) { e.preventDefault(); openAt(to.desk, to.path); }
});
const themeVars = () => { const c = getComputedStyle(document.documentElement); return Object.fromEntries(['--acc', '--acc-rgb', '--text', '--text2', '--dim', '--faint', '--ok', '--warn', '--bad'].map(k => [k, c.getPropertyValue(k).trim()])); };
const wframes = () => $$('iframe.wfr');
function tellWidgets(m) { wframes().forEach(f => f.contentWindow && f.contentWindow.postMessage(m, location.origin)); }
addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data || !e.data.vantage) return;
  const w = appWin(e.source);
  if (w) {
    const m = e.data;
    if (m.vantage === 'app') { dropApp(w); w.can = Array.isArray(m.can) ? m.can : []; tellApp(w, { vantage: 'app', can: typeof shareSheet === 'function' && S.byDesk.groups ? ['share', 'media'] : ['media'] }); }
    else if (m.vantage === 'media' && w.can) setMedia(w, m.media);
    else if (m.vantage === 'share' && w.can && typeof shareSheet === 'function') shareSheet(w, m);
    return;
  }
  const f = wframes().find(x => x.contentWindow === e.source); if (!f) return;
  const m = e.data;
  if (m.vantage === 'hello') e.source.postMessage({ vantage: 'theme', light: !!S.L.prefs.light, vars: themeVars() }, location.origin);
  else if (m.vantage === 'height' && m.height > 0) f.style.height = clamp(Math.round(m.height), 40, 1200) + 'px';
  else if (m.vantage === 'open') openAt(f.dataset.desk, m.path);
});
function appWidget(wd) {
  const m = ((S.widgets || {})[wd.desk] || []).find(x => x.id === wd.wid), a = appInfo(wd.desk);
  return {
    title: m ? m.title : wd.name || wd.wid, w: clamp(m && +m.width || 280, 180, 600),
    render(b) {
      if (!m) return void add(b, h('div', { class: 'empty', style: { padding: '12px' } }, S.widgets ? 'Unavailable' : 'Loading'));
      if (isLocal(m.url)) {
        b.classList.add('wframe');
        const f = h('iframe', { class: 'wfr', src: m.url, 'data-desk': wd.desk, title: m.title, style: { height: clamp(+m.height || 160, 40, 1200) + 'px' } });
        f.addEventListener('load', () => { try { f.contentDocument.addEventListener('pointerdown', closePop, true); } catch { } });
        return void add(b, f);
      }
      let gone = false;
      const load = async () => {
        let d = null;
        try { const r = await fetch(m.data, { credentials: 'include', headers: { accept: 'application/json' } }); if (r.ok && !r.redirected) d = await r.json(); } catch { }
        if (!gone) clear(b, d && typeof d === 'object' ? dataWidget(wd.desk, d, load) : h('div', { class: 'empty', style: { padding: '12px' } }, 'Unavailable'));
      };
      add(b, h('div', { class: 'empty', style: { padding: '12px' } }, 'Loading'));
      load();
      const t = setInterval(() => { if (!document.hidden) load(); }, Math.max(10, +m.refresh || 60) * 1000), off = on('refresh', load);
      return () => { gone = true; clearInterval(t); off(); };
    },
    menu: () => a && a.href && a.live && wd.desk !== 'vantage' ? [{ label: 'Open ' + a.title, icon: 'pop', on: () => openApp(wd.desk) }] : [],
  };
}
/* draw a widget's json: text only, local links only */
function dataWidget(desk, d, again) {
  const tone = t => ['ok', 'warn', 'bad', 'acc'].includes(t) ? ' ' + t : '';
  const str = v => v == null || typeof v === 'object' ? '' : String(v).slice(0, 400);
  const list = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
  const nums = Array.isArray(d.spark) ? d.spark.map(Number).filter(Number.isFinite).slice(-200) : [];
  const post = async b => {
    try { const r = await fetch(b.post, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b.body === undefined ? null : b.body) }); if (!r.ok) throw 0; }
    catch { toast(str(b.label) + ' failed', 'bad'); }
    again();
  };
  return [
    str(d.value) || str(d.label) ? h('div', { class: 'row dwv' }, str(d.value) ? h('span', { class: 'dwn' + tone(d.tone) }, str(d.value)) : null, h('span', { class: 'dim' }, str(d.label))) : null,
    str(d.text) ? h('div', { class: 'dwt' }, str(d.text)) : null,
    nums.length > 1 ? h('div', { class: 'dws' }, spark(nums, 230, 26)) : null,
    list(d.rows).slice(0, 20).map(x => h(isLocal(x.url) ? 'button' : 'div', { class: 'dwr', onclick: isLocal(x.url) ? () => openAt(desk, x.url) : null },
      h('span', { class: 'grow ell' }, str(x.label)), h('span', { class: 'mono' + tone(x.tone) }, str(x.value)))),
    list(d.buttons).length ? h('div', { class: 'row dwb' }, list(d.buttons).slice(0, 6).map(b => isLocal(b.url) ? h('button', { class: 'btn', onclick: () => openAt(desk, b.url) }, str(b.label))
      : isLocal(b.post) ? h('button', { class: 'btn', onclick: e => { e.currentTarget.disabled = true; post(b); } }, str(b.label)) : null)) : null,
  ];
}
/* everything that can be added: ours, then each app's */
function widgetChoices() {
  const own = Object.entries(WIDGETS).filter(([, T]) => !T.desk || (S.byDesk[T.desk] && S.byDesk[T.desk].zest === 'live')).map(([k, T]) => ({ label: T.title + (T.net ? ' (internet)' : ''), has: hasW(k) && k !== 'notes', on: () => addWidget(k) }));
  const theirs = Object.entries(S.widgets || {}).flatMap(([desk, ws]) => ws.map(x => ({ desk, label: x.title, has: S.L.widgets.some(w => w.type === 'app' && w.desk === desk && w.wid === x.id), on: () => addWidget('app', { desk, wid: x.id, name: x.title }) })));
  return { own, theirs };
}
function widgetEl(wd, mobile) {
  const T = wd.type === 'app' ? appWidget(wd) : WIDGETS[wd.type]; if (!T) return null;
  const bd = h('div', { class: 'wbd' });
  const hd = h('div', { class: 'wh' }, h('span', { class: 'lbl' }, wd.title || T.title),
    mobile ? [['↑', -1], ['↓', 1]].map(([t, n]) => h('button', { class: 'wb hm', title: n < 0 ? 'Move up' : 'Move down', onclick: () => moveWidget(wd, n) }, t)) : null,
    h('button', { class: 'wb', title: 'Widget menu', onclick: e => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); menu(r.left, r.bottom, [...(T.menu ? T.menu() : []), { label: 'Remove widget', icon: 'x', danger: true, on: () => removeWidget(wd) }]); } }, icon('dots')));
  const el = h('div', { class: 'wdg', 'data-w': wd.id, style: { width: T.w + 'px' } }, hd, bd);
  const draw = () => { if (wd.type === 'notes' && bd.firstChild) return; bd.replaceChildren(); return T.render(bd, wd); };
  const stop = draw();
  el._off = (T.on || []).map(ev => on(ev, draw));
  if (typeof stop === 'function') el._off.push(stop);
  if (!mobile) {
    const sp = dev().wpos[wd.id]; if (sp) { wd.x = sp.x; wd.y = sp.y; }
    { const { W, H } = area(); wd.x = clamp(wd.x, 0, Math.max(0, W - T.w)); wd.y = clamp(wd.y, 0, Math.max(0, H - 60)); }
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
      const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); document.body.classList.remove('drag-on'); dev().wpos[wd.id] = { x: wd.x, y: wd.y }; saveLayout(); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  }
  return el;
}
function renderWidgets() {
  const box = $('#widgets');
  $$('.wdg', box).forEach(e => (e._off || []).forEach(f => f()));
  // on a phone they live in the home page; building them here would clamp their desktop spots to the phone
  clear(box, inMobile() ? null : S.L.widgets.map(wd => widgetEl(wd)));
  if (inMobile()) renderMobile(true);
  needData();
}
function moveWidget(wd, n) {
  const a = S.L.widgets, i = a.indexOf(wd), j = i + n; if (i < 0 || j < 0 || j >= a.length) return;
  a.splice(j, 0, a.splice(i, 1)[0]); renderWidgets(); saveLayout();
}
function addWidget(type, more) {
  const { W } = area();
  const id = rid();
  S.L.widgets.push({ id, type, ...more, x: Math.max(0, Math.round(W / 2 - 140)), y: 60 });
  S.L.prefs.widgets = true; applyPrefs();
  renderWidgets(); saveLayout();
  if (inMobile()) { // show where it went
    const hp = homePref(); hp.off = hp.off.filter(x => x !== 'widgets');
    goHome();
    const m = $('#mhome'), el = $(`[data-w="${id}"]`, m);
    if (el) m.scrollTop += el.getBoundingClientRect().top - m.getBoundingClientRect().top - 20;
  }
}
function removeWidget(wd) {
  S.L.widgets = S.L.widgets.filter(x => x !== wd);
  for (const d of Object.values(S.L.devices || {})) if (d.wpos) delete d.wpos[wd.id];
  if (wd.type === 'notes') delete S.L.notes[wd.id];
  renderWidgets(); saveLayout();
}
function widgetMenu(x, y) {
  const { own, theirs } = widgetChoices(), item = c => ({ label: c.label, icon: c.has ? 'check' : 'plus', on: c.on });
  menu(x, y, [{ head: 'Add widget' }, ...own.map(item), ...theirs.flatMap((c, i) => [i && theirs[i - 1].desk === c.desk ? null : { head: (appInfo(c.desk) || {}).title || c.desk }, item(c)])]);
}
/* shown by widgets that need the outside internet until it's allowed */
function netAsk() {
  return h('div', { class: 'empty', style: { padding: '10px', lineHeight: 1.5 } },
    h('div', { style: { marginBottom: '8px' } }, 'Needs data from outside your ship'),
    h('button', { class: 'btn', onclick: () => { S.L.prefs.net = true; saveLayout(); emit('crypto'); emit('weather'); needData(); renderTray(); } }, 'Allow'));
}
/* external data, fetched only while some widget shows it */
const hasW = t => S.L.widgets.some(w => w.type === t);
let lastCrypto = 0, lastWx = 0;
async function loadCrypto(force) {
  if (!S.L.prefs.net || !hasW('crypto') || (!force && Date.now() - lastCrypto < 110e3)) return;
  lastCrypto = Date.now();
  try {
    const r = await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum&sparkline=true&price_change_percentage=24h');
    if (r.ok) { S.crypto = await r.json(); emit('crypto'); }
  } catch { }
}
async function loadWeather(force) {
  if (!S.L.prefs.net || !S.L.weather || !hasW('weather') || (!force && Date.now() - lastWx < 15 * 60e3)) return;
  lastWx = Date.now();
  const L = S.L.weather, f = S.L.prefs.units !== 'c';
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${L.lat}&longitude=${L.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=5${f ? '&temperature_unit=fahrenheit&wind_speed_unit=mph' : ''}`;
    const r = await fetch(u);
    S.weather = r.ok ? await r.json() : false;
  } catch { S.weather = false; }
  emit('weather');
}
let verseAt = 0;
async function loadVerse() { // it changes at midnight UTC
  const day = Math.floor(Date.now() / 864e5);
  if (!hasW('verse') || !(S.byDesk.verse && S.byDesk.verse.zest === 'live') || (S.verse && S.verse.day === day) || Date.now() - verseAt < 50e3) return;
  verseAt = Date.now();
  try {
    const r = await fetch('/verse/verse', { credentials: 'include' });
    if (!r.ok || !/svg/.test(r.headers.get('content-type') || '')) throw 0;
    const t = [...new DOMParser().parseFromString(await r.text(), 'image/svg+xml').querySelectorAll('foreignObject')].map(x => x.textContent.replace(/\s+/g, ' ').trim());
    S.verse = { day, text: t[0], ref: t[1] || '' };
  } catch { if (!S.verse || !S.verse.text) S.verse = { text: '' }; }
  emit('verse');
}
function needData() { loadCrypto(); loadWeather(); loadVerse(); }

/* desktop context menu */
function deskMenu(e) {
  if (e.defaultPrevented || e.target.closest('.wdg, .win')) return; // a tile already opened its own menu
  e.preventDefault();
  menu(e.clientX, e.clientY, [
    { label: 'Open launcher', icon: 'grid', k: 'Ctrl K', on: openLauncher },
    inMobile() ? { label: 'Edit home layout', icon: 'sliders', on: () => editHome(true) } : null,
    { label: 'Add widget…', icon: 'plus', on: () => widgetMenu(e.clientX, e.clientY) },
    { label: inMobile() ? 'Home' : 'Show desktop', icon: 'home', on: showDesktop },
    '-',
    { head: 'Wallpaper' },
    ...WALLS.map(w => ({ label: w[0].toUpperCase() + w.slice(1), on: () => setWall(w) })),
    SHUF.url() && S.L.prefs.wall === 'shuffle' ? { label: 'Next picture', icon: 'next', on: () => SHUF.next() } : null,
    '-',
    { label: 'Settings', icon: 'gear', on: () => openSys('settings') },
  ]);
}

/* ================= native views ================= */
const VIEWS = {};
/* remember where a pane's scrollers are, to put them back after it redraws */
function scrollOf(pane) {
  const at = $$('.scroll, .slist', pane).map(e => [e.scrollTop, e.scrollLeft]);
  return () => $$('.scroll, .slist', pane).forEach((e, i) => { if (at[i]) [e.scrollTop, e.scrollLeft] = at[i]; });
}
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
  const st = { desk: (w.opts && w.opts.desk) || 'vantage', tab: (w.opts && w.opts.tab) || 'overview', q: '', file: null, rev: null, diffRev: (w.opts && w.opts.diffRev) || null };
  const cache = {};
  const q = h('input', { class: 'inp', placeholder: 'Filter', oninput: () => { st.q = q.value.toLowerCase(); drawList(); } });
  const list = h('div', { class: 'slist' });
  const main = h('div', { class: 'main' });
  root.append(h('div', { class: 'pane' }, h('div', { class: 'split strip' }, h('div', { class: 'side' }, q, list), main)));
  const drawList = () => {
    clear(list, S.desks.filter(d => !st.q || d.desk.includes(st.q) || ((d.docket && d.docket.title) || '').toLowerCase().includes(st.q)).map(d =>
      h('div', { class: 'si' + (d.desk === st.desk ? ' on' : ''), onclick: () => { if (!dropEdit(st)) return; st.desk = d.desk; st.file = null; st.rev = null; st.diffRev = null; drawList(); drawMain(); } },
        appIcon(d.desk, 'sm'), h('span', { class: 'n' }, (d.docket && d.docket.title) || d.desk),
        h('span', { class: 'dot ' + (d.blocked ? 'warn' : d.zest === 'live' ? 'ok' : '') }))));
  };
  const showSel = () => requestAnimationFrame(() => { // phones: the desk list is a strip along the top
    const el = $('.si.on', list); if (el && inMobile()) list.scrollLeft += el.getBoundingClientRect().left - list.getBoundingClientRect().left - 8;
  });
  const get = async (key, path) => {
    if (cache[key] && Date.now() - cache[key].t < 20e3) return cache[key].v;
    const v = await api(path); cache[key] = { v, t: Date.now() }; return v;
  };
  const tabs = ['overview', 'agents', 'access', 'files', 'history'];
  let drawId = 0;
  const drawMain = async () => {
    const my = ++drawId;
    const d0 = S.byDesk[st.desk];
    clear(main, busy());
    let d;
    try { d = await get('d:' + st.desk, '/desk/' + st.desk); } catch { if (my === drawId) clear(main, h('div', { class: 'empty' }, 'Could not read %' + st.desk)); return; }
    if (my !== drawId) return;
    if (!d.here) return clear(main, h('div', { class: 'empty' }, '%' + st.desk + ' is not on this ship'));
    const k = d.docket || {};
    const body = h('div', { class: 'scroll' });
    clear(main,
      h('div', { class: 'dhead' + (st.tab === 'files' || st.tab === 'history' ? ' slim' : '') }, appIcon(d.desk, 'lg'),
        h('div', { class: 'grow' },
          h('div', { class: 'row' }, h('h2', null, k.title || d.desk), h('span', { class: 'mono dim' }, '%' + d.desk), k.version ? h('span', { class: 'chip' }, 'v' + k.version) : null, zestChip(d0 || d)),
          k.info ? h('div', { class: 'info' }, k.info) : null,
          h('div', { class: 'acts' }, deskActions(d0 || d)))),
      h('div', { class: 'tabs' }, tabs.map(t => h('button', { class: 'tab' + (st.tab === t ? ' on' : ''), onclick: () => { st.tab = t; drawMain(); } }, t,
        t === 'agents' ? h('span', { class: 'badge z' }, d.agents.length) : t === 'files' ? h('span', { class: 'badge z' }, d.files) : t === 'history' ? h('span', { class: 'badge z' }, d.rev) : null))),
      body);
    TABS[st.tab](body, d, k, my);
  };
  w.dirty = () => editDirty(st);
  w.layers = () => st.tab === 'files' && (st.file || st.edit) ? [() => { if (dropEdit(st)) st.file = null; drawMain(); }, ...(st.review ? [st.review] : [])] : st.tab === 'history' && st.diffRev ? [() => { st.diffRev = null; drawMain(); }] : [];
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
          (S.widgets || {})[d.desk] ? kvf('Widgets', h('span', { class: 'row', style: { flexWrap: 'wrap' } }, widgetChoices().theirs.filter(c => c.desk === d.desk).map(c => h('button', { class: 'btn', title: 'Add to the desktop', onclick: c.on }, icon('plus'), c.label)))) : null,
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
      const split = h('div', { class: 'split md', style: { height: '100%' } }); // phones: list, then detail
      const side = h('div', { class: 'side wide' });
      const view = h('div', { class: 'main' });
      b.style.overflow = 'hidden';
      add(b, split);
      add(split, side, h('div', { class: 'main' }, h('button', { class: 'btn mback', onclick: () => { if (!E.leave()) return; st.file = null; $$('.tn.on', side).forEach(x => x.classList.remove('on')); showFile(); } }, '‹ Files'), view));
      const revSel = h('select', { class: 'inp', style: { margin: '6px' }, onchange: () => { if (!dropEdit(st)) return void (revSel.value = st.rev || ''); st.rev = revSel.value ? +revSel.value : null; st.file = null; drawMain(); } },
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
            tree.append(h('div', { class: 'tn' + (st.file === v ? ' on' : ''), style: ind, title: v, onclick: e => { if (!E.leave()) return; st.file = v; showFile(); $$('.tn.on', tree).forEach(x => x.classList.remove('on')); e.currentTarget.classList.add('on'); } }, icon('file'), label));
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
      const reload = file => { // after a commit
        for (const k of ['d:' + d.desk, 'h:' + d.desk, 't:' + d.desk + ':null']) delete cache[k];
        st.rev = null; st.file = file || null; st.edit = null;
        if (st.file) st.file.split('/').slice(1, -2).reduce((pre, s) => { open.add(pre + s); return pre + s + '/'; }, '');
        loadDesks(); drawMain();
      };
      const E = fileActions({ desk: d.desk, rev: d.rev, paths, view, st, w, reload, back: () => showFile() });
      if (!st.rev) { side.insertBefore(E.bar, tree); E.drop(side); }
      const showFile = async () => {
        split.classList.toggle('det', !!st.file);
        if (st.edit && st.edit.desk === d.desk) return E.editor();
        if (!st.file) return clear(view, h('div', { class: 'empty' }, paths.length + ' files · pick one'));
        const fp = st.file, img = /\/(png|jpe?g|gif|webp|svg|ico)$/.test(fp);
        const rawUrl = API + '/raw/' + d.desk + fp + (st.rev ? '?rev=' + st.rev : '');
        clear(view, busy());
        if (img) return clear(view, h('div', { class: 'fhead' }, h('span', { class: 'mono grow ell', title: fp }, fp), E.buttons(fp, null, st.rev), h('a', { class: 'btn', href: rawUrl, target: '_blank' }, icon('pop'), 'Raw')),
          h('div', { class: 'scroll', style: { display: 'grid', placeItems: 'center', background: 'repeating-conic-gradient(#111 0 25%, #161616 0 50%) 0 0/16px 16px' } }, h('img', { src: rawUrl, style: { maxWidth: '90%', maxHeight: '90%' } })));
        let f;
        try { f = await api('/file/' + d.desk + fp + (st.rev ? '?rev=' + st.rev : '')); } catch { return clear(view, h('div', { class: 'empty' }, 'Could not read file')); }
        if (st.file !== fp) return;
        const head = h('div', { class: 'fhead' }, h('span', { class: 'mono grow ell', title: fp }, fp + (st.rev ? '  @ rev ' + st.rev : '')), h('span', { class: 'mono dim' }, bytes(f.bytes)),
          f.text != null ? copyBtn(f.text) : null, E.buttons(fp, f, st.rev));
        if (f.binary) return clear(view, head, h('div', { class: 'empty' }, 'Binary · ' + bytes(f.bytes)));
        clear(view, head, h('div', { class: 'scroll' }, codeBlock(f.text, fp)));
      };
      showFile();
    },
    async history(b, d, k, my) {
      let hist;
      try { hist = await get('h:' + d.desk, '/history/' + d.desk); } catch { return add(b, h('div', { class: 'empty' }, 'Could not read history')); }
      if (my !== drawId) return;
      if (st.diffRev === 'latest') st.diffRev = hist.rev;
      const split = h('div', { class: 'split md', style: { height: '100%' } });
      const left = h('div', { class: 'scroll revs' });
      const right = h('div', { class: 'scroll' });
      b.style.overflow = 'hidden';
      add(b, split);
      add(split, left, h('div', { class: 'main' }, h('button', { class: 'btn mback', onclick: () => { st.diffRev = null; drawRevs(); drawDiff(); } }, '‹ Revisions'), right));
      const drawRevs = () => clear(left, h('table', { class: 't' }, h('thead', null, h('tr', null, h('th', null, 'Rev'), h('th', null, 'Date'), h('th', null, 'Hash'))),
        h('tbody', null, hist.revs.map(r => h('tr', { class: st.diffRev === r.rev ? 'on' : '', style: { cursor: 'pointer' }, onclick: () => { st.diffRev = r.rev; drawRevs(); drawDiff(); } },
          h('td', { class: 'mono' }, r.rev), h('td', { class: 'mono dim' }, fmtDate(r.date)), h('td', { class: 'mono faint', title: r.hash }, shortHash(r.hash)))))),
        hist.rev > hist.revs.length ? h('div', { class: 'empty' }, 'older revisions not shown') : null);
      const drawDiff = async () => {
        split.classList.toggle('det', !!st.diffRev);
        if (!st.diffRev) return clear(right, h('div', { class: 'empty' }, hist.rev + ' revisions · pick one to see what changed'));
        clear(right, busy());
        const n = st.diffRev;
        let df; try { df = await get('df:' + d.desk + ':' + n, `/diff/${d.desk}/${n}`); } catch { return clear(right, h('div', { class: 'empty' }, 'Could not diff')); }
        if (st.diffRev !== n) return;
        const fl = (cls, sign, arr, rev) => arr.map(p => h('div', { class: 'tn', onclick: () => { st.tab = 'files'; st.rev = rev === hist.rev ? null : rev; st.file = p; drawMain(); } }, h('span', { class: cls }, sign), p));
        clear(right, h('div', { class: 'pad' },
          h('div', { class: 'row', style: { marginBottom: '10px' } }, h('b', null, 'Revision ' + n), h('span', { class: 'dim' }, fmtDate(df.date)), h('span', { class: 'grow' }),
            n > 1 ? h('button', { class: 'btn', title: 'Undo this revision', onclick: () => undoRev(d, df, n, () => { for (const k of ['d:' + d.desk, 'h:' + d.desk, 't:' + d.desk + ':null']) delete cache[k]; st.diffRev = 'latest'; loadDesks(); drawMain(); }) }, icon('undo'), 'Undo') : null,
            h('span', { class: 'mono diff-a' }, '+' + df.added.length), h('span', { class: 'mono diff-c' }, '~' + df.changed.length), h('span', { class: 'mono diff-r' }, '−' + df.removed.length)),
          h('div', { class: 'tree' }, fl('diff-a', '+', df.added, n), fl('diff-c', '~', df.changed, n), fl('diff-r', '−', df.removed, n - 1)),
          !df.added.length && !df.changed.length && !df.removed.length ? h('div', { class: 'empty' }, 'No file changes (merge or metadata only)') : null));
      };
      drawRevs(); drawDiff();
    },
  };
  w.onOpts = o => { if (o.desk && !dropEdit(st)) return; if (o.desk) { st.desk = o.desk; st.file = null; st.rev = null; st.diffRev = null; } if (o.tab) st.tab = o.tab; if (o.diffRev) st.diffRev = o.diffRev; drawList(); showSel(); drawMain(); };
  const off = on('desks', () => { drawList(); delete cache['d:' + st.desk]; });
  drawList(); showSel(); drawMain();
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
  let shown = '';
  const draw = () => {
    const at = shown === st.tab + st.ship && scrollOf(pane); shown = st.tab + st.ship;
    const body = h('div', { class: 'scroll' });
    clear(pane,
      h('div', { class: 'tabs' },
        h('button', { class: 'tab' + (st.tab === 'installed' ? ' on' : ''), onclick: () => { st.tab = 'installed'; draw(); } }, 'Installed', h('span', { class: 'badge z' }, S.desks.length)),
        h('button', { class: 'tab' + (st.tab === 'get' ? ' on' : ''), onclick: () => { st.tab = 'get'; draw(); } }, 'Get apps'),
        h('span', { class: 'grow' }),
        h('button', { class: 'wb', title: 'Refresh', onclick: () => { loadDesks(); loadAllies(); } }, icon('refresh'))),
      body);
    st.tab === 'installed' ? installed(body) : getApps(body);
    if (at) at();
  };
  const installed = b => {
    const rows = S.desks;
    add(b, h('table', { class: 't apps' },
      h('thead', null, h('tr', null, ['', 'App', 'Desk', 'Version', 'Source', 'Status', 'Agents', ''].map(x => h('th', null, x)))),
      h('tbody', null, rows.map(d => {
        const k = d.docket || {}, live = d.agents.filter(a => a.live).length;
        return h('tr', { onclick: e => { if (inMobile() && !e.target.closest('button')) inspect(d.desk); }, oncontextmenu: e => { e.preventDefault(); menu(e.clientX, e.clientY, [{ label: 'Inspect', icon: 'info', on: () => inspect(d.desk) }, launchable(d) ? { label: 'Open', on: () => openApp(d.desk) } : null]); } },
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
    add(b, h('div', { class: 'split strip col', style: { height: '100%' } }, side, main));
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
  const offs = [on('desks', draw), on('treaty', draw)];
  draw(); loadAllies();
  if (st.ship) pollTreaties(st.ship);
  w.onOpts = o => { Object.assign(st, o); draw(); if (o.ship) { const inpE = $('.side .inp', pane); if (inpE) inpE.value = o.ship; } };
  return () => offs.forEach(f => f());
};
async function install(s, d, then) { // then: once it's running
  try { await post(`/install/${s}/${d}`); toast(`Installing %${d} from ${s}…`, 'ok'); }
  catch (e) { return toast('Install failed: ' + e.message, 'bad'); }
  let n = 0; const t = setInterval(async () => {
    await loadDesks(); n++;
    const x = S.byDesk[d], up = x && x.zest === 'live';
    if ((up && x.docket && ['glob', 'site'].includes(x.docket.chad)) || n > 40) { clearInterval(t); if (up) then ? then() : toast(`%${d} installed`, 'ok'); else if (then) toast(`%${d} hasn’t arrived from ${s} yet. It will install when they’re online.`); }
  }, 3000);
}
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
  const t0 = Date.now(), mem = memoryPanel();
  const draw = () => {
    const v = S.vitals;
    if (!v) return clear(pane, busy());
    const kpi = (l, val, sub, sp) => h('div', { class: 'kpi' }, h('div', { class: 'lbl' }, l), h('div', { class: 'v' }, val, sub ? h('small', null, ' ' + sub) : null), sp || null);
    const up = Math.floor((Date.now() - t0) / 1000), at = scrollOf(pane);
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
      mem,
      h('div', { class: 'pad', style: { paddingTop: 0 } }, h('div', { class: 'lbl sec' }, 'Desks')),
      h('table', { class: 't mon' },
        h('thead', null, h('tr', null, ['Desk', 'Status', 'Source', 'Agents', 'Hash'].map(x => h('th', null, x)))),
        h('tbody', null, S.desks.map(d => h('tr', { style: { cursor: 'pointer' }, onclick: () => inspect(d.desk) },
          h('td', null, h('span', { class: 'row' }, appIcon(d.desk, 'sm'), h('span', { class: 'mono' }, '%' + d.desk))),
          h('td', null, zestChip(d)),
          h('td', { class: 'mono dim' }, srcText(d)),
          h('td', { class: 'mono' }, d.agents.map(a => h('span', { class: a.live ? '' : 'faint', style: { marginRight: '8px' } }, a.name))),
          h('td', { class: 'mono faint', title: d.hash }, shortHash(d.hash))))))));
    at();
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
  const dimmer = () => h('input', { type: 'range', title: p.light ? 'Lighten' : 'Darken', min: 0, max: 90, value: p.wallDim === undefined ? 45 : p.wallDim, style: { width: '140px' }, oninput: e => { p.wallDim = +e.target.value; paintWall(); }, onchange: () => saveLayout() });
  const shufInfo = h('span', { class: 'mono dim ell', style: { minWidth: 0 } }), drawInfo = () => { shufInfo.textContent = SHUF.info(); };
  drawInfo();
  /* serving / : lives in the agent, not the layout */
  const homeEl = h('div');
  let RT = null;
  const loadRoot = async () => { try { RT = await api('/root'); } catch { RT = false; } drawHome(); };
  const setRoot = async (on, guest) => {
    try { await post('/root', { on, guest }); } catch { toast('Not saved: visitor page must be a path on this ship, like /guestbook', 'bad'); }
    setTimeout(loadRoot, 1200);
  };
  function drawHome() {
    if (RT === null) return clear(homeEl, h('div', { class: 'dim' }, 'Loading'));
    if (RT === false) return clear(homeEl, h('div', { class: 'bad' }, 'Could not read'));
    const opts = [['', 'Login page'], ...(RT.hawk ? [['/-', 'Hawk public page (/-)']] : [])];
    const custom = RT.guest && !opts.some(o => o[0] === RT.guest);
    const path = h('input', { class: 'inp', placeholder: '/guestbook', value: custom ? RT.guest : '', style: { width: '160px', display: custom ? '' : 'none' } });
    const sel = h('select', { class: 'inp', onchange: e => { if (e.target.value === '*') { path.style.display = ''; path.focus(); } else { path.style.display = 'none'; setRoot(RT.on, e.target.value); } } },
      opts.map(([v, l]) => h('option', { value: v, selected: !custom && RT.guest === v }, l)), h('option', { value: '*', selected: custom }, 'Another path…'));
    path.addEventListener('change', () => setRoot(RT.on, path.value.trim()));
    const own = RT.owner || 'nothing';
    clear(homeEl,
      kvf('Serve at /', h('label', { class: 'row', style: { cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: RT.on, onchange: e => setRoot(e.target.checked, RT.guest || (RT.hawk && !RT.on ? '/-' : '')) }),
        'Open Vantage when you go to your ship\'s address')),
      kvf('Visitors see', h('span', { class: 'row' }, sel, path)),
      kvf('Now', h('span', { class: RT.on && !RT.held ? 'warn' : 'dim' }, `/ is served by %${own}` + (RT.on && !RT.held ? ' · taking it back within 5 min' : ''))),
      h('div', { class: 'faint hint' },
        `Only your own login opens Vantage. Anyone else, including other ships signed in with their ship, goes to the visitor page. Turning this off gives / back to %${RT.prev || 'docket'}.`));
  }
  loadRoot();
  const draw = jump => {
    const at = scrollOf(pane);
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
    const seg = (key, opts) => h('div', { class: 'seg', style: { width: '380px' } }, opts.map(([v, l]) => h('button', { class: (typeof v === 'boolean' ? !!p[key] : p[key]) === v ? 'on' : '', onclick: () => { p[key] = v; if (key === 'units') { S.weather = null; loadWeather(true); } commit(); } }, l)));
    const toggle = (key, l) => h('label', { class: 'row', style: { cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: !!p[key], onchange: e => { p[key] = e.target.checked; commit(); } }), l);
    clear(pane, h('div', { class: 'scroll pad' },
      h('div', { class: 'lbl sec', id: 'set-look' }, 'Appearance'),
      kvf('Mode', seg('light', [[false, 'dark'], [true, 'light']])),
      kvf('Accent', h('span', { class: 'row' }, ACCENTS.map(c => h('span', { class: 'sw' + (SHUF.accent() === c ? ' on' : ''), style: { background: c }, onclick: () => { setAccent(c); commit(); } })),
        h('input', { type: 'color', class: 'accin', value: SHUF.accent(), style: { width: '28px', height: '20px', border: 0, background: 'none', padding: 0 }, oninput: e => { setAccent(e.target.value); applyPrefs(); }, onchange: e => { setAccent(e.target.value); commit(); } }))),
      kvf('Wallpaper', h('div', { class: 'seg', style: { width: '380px' } }, WALLS.map(x => h('button', { class: p.wall === x ? 'on' : '', onclick: () => setWall(x) }, x)))),
      p.wall === 'image' ? kvf('Picture', h('span', { class: 'row', style: { flexWrap: 'wrap' } }, h('button', { class: 'btn', onclick: pickWall }, icon('up'), 'Choose'), h('button', { class: 'btn', onclick: () => openSys('storage') }, icon('cloud'), 'Storage'), dimmer())) : null,
      p.wall === 'shuffle' ? [
        kvf('Folder', h('span', { class: 'row', style: { flexWrap: 'wrap' } }, h('button', { class: 'btn', onclick: SHUF.pick }, icon('folder'), inMobile() ? 'This device' : 'This computer'), h('button', { class: 'btn', onclick: () => openSys('storage') }, icon('cloud'), 'Storage'), shufInfo)),
        kvf('Change every', h('span', { class: 'row', style: { flexWrap: 'wrap' } }, h('div', { class: 'seg', style: { width: '380px' } }, [[5, '5 min'], [30, '30 min'], [60, 'hour'], [1440, 'day']].map(([v, l]) => h('button', { class: SHUF.every() === v ? 'on' : '', onclick: () => { p.wallEvery = v; commit(); } }, l))), h('button', { class: 'btn', onclick: () => SHUF.next() }, icon('next'), 'Next'))),
        kvf('Colours', h('span', { class: 'row', style: { flexWrap: 'wrap', gap: '16px' } }, h('label', { class: 'row', style: { cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: p.wallTint !== false, onchange: e => { p.wallTint = e.target.checked; commit(); } }), 'Match each picture'), dimmer()))] : null,
      kvf('Clock', h('span', { class: 'row', style: { gap: '16px' } }, toggle('h24', '24-hour'), toggle('seconds', 'Seconds'))),
      kvf('Widgets', h('span', { class: 'row', style: { gap: '16px' } }, toggle('widgets', 'Show on desktop'), toggle('motion', 'Animated wallpaper'))),
      kvf('Units', seg('units', [['f', '°F · mph'], ['c', '°C · km/h']])),

      h('div', { class: 'lbl sec', id: 'set-saver' }, 'Screensaver'),
      kvf('Start after', h('span', { class: 'row', style: { flexWrap: 'wrap' } }, h('div', { class: 'seg', style: { width: '380px' } }, [[0, 'never'], [2, '2 min'], [5, '5'], [10, '10'], [20, '20'], [60, '1 hour']].map(([v, l]) => h('button', { class: SAVER.mins() === v ? 'on' : '', onclick: () => { p.saver = v; commit(); if (v && !SAVER.app()) askSaver(); } }, l))),
        SAVER.app() ? h('button', { class: 'btn', onclick: () => SAVER.start() }, 'Try it') : h('button', { class: 'btn', onclick: () => askSaver() }, 'Install Drift'))),
      SAVER.all().length > 1 ? kvf('Shown by', h('select', { class: 'inp', onchange: e => { p.saverApp = e.target.value; commit(); } }, SAVER.all().map(d => h('option', { value: d, selected: d === SAVER.app() }, (appInfo(d) || {}).title || d)))) : null,

      h('div', { class: 'lbl sec', id: 'set-clocks' }, 'World clocks'),
      L.clocks.map((c, i) => h('div', { class: 'f' }, h('span', null, c.label), h('span', { class: 'row' }, h('span', { class: 'mono dim grow' }, c.tz + '  ' + tzOffset(c.tz)),
        h('button', { class: 'btn ib', disabled: i === 0, onclick: () => { L.clocks.splice(i - 1, 0, L.clocks.splice(i, 1)[0]); commit(); } }, '↑'),
        h('button', { class: 'btn ib', onclick: () => { L.clocks.splice(i, 1); commit(); renderTray(); } }, icon('x'))))),
      h('div', { class: 'row', style: { marginTop: '6px' } }, tzSel, tzLbl, h('button', { class: 'btn', onclick: () => { const z = tzSel.value; L.clocks.push({ tz: z, label: tzLbl.value.trim() || z.split('/').pop().replace(/_/g, ' ') }); commit(); renderTray(); } }, icon('plus'), 'Add')),

      h('div', { class: 'lbl sec', id: 'set-weather' }, 'Weather location'),
      kvf('Current', L.weather ? h('span', { class: 'row' }, h('span', { class: 'mono grow' }, `${L.weather.name}  ${(+L.weather.lat).toFixed(2)}, ${(+L.weather.lon).toFixed(2)}`),
        h('button', { class: 'btn', onclick: () => { L.weather = null; S.weather = null; saveLayout(); emit('weather'); draw(); } }, 'Forget')) : h('span', { class: 'dim' }, 'Not set')),
      p.net ? h('div', { class: 'row', style: { marginTop: '6px' } }, wxIn, h('button', { class: 'btn', onclick: findCity }, icon('search'), 'Find'))
        : h('div', { class: 'dim', style: { marginTop: '6px' } }, 'Allow outside data (below) to look up a city.'),
      wxRes,

      h('div', { class: 'lbl sec', id: 'set-privacy' }, 'Privacy'),
      kvf('Outside data', h('span', { class: 'row', style: { gap: '16px' } }, toggle('net', 'Allow widgets to fetch from the internet'))),
      h('div', { class: 'faint hint' }, 'Off: Vantage only talks to your ship. On: weather (open-meteo) and markets (coingecko) load from your browser. Fonts are bundled.'),

      h('div', { class: 'lbl sec', id: 'set-notifs' }, 'Notifications'),
      kvf('Banners', h('span', { class: 'row', style: { gap: '16px' } }, toggle('dnd', 'Do not disturb'))),
      kvf('Alerts', h('div', { class: 'away' }, awayToggles(() => draw()), PUSH.id ? h('button', { class: 'btn', onclick: () => PUSH.test().then(() => toast('Sent. It shows once Vantage isn’t in front', 'ok'), e => toast('Failed: ' + e.message, 'bad')) }, 'Test') : null)),
      PUSH.able ? h('div', { class: 'faint hint' }, 'When closed: your ship pings this browser’s maker (Google, Apple, Mozilla or Microsoft), and this device then reads the message from your ship. The ping has nothing in it, but they can see when it was sent.') : null,
      kvf('Muted', p.muted.length ? h('span', { class: 'row', style: { flexWrap: 'wrap' } }, p.muted.map(d => h('button', { class: 'btn', title: 'Unmute', onclick: () => { p.muted = p.muted.filter(x => x !== d); commit(); renderTray(); } }, (appInfo(d) || {}).title || d || 'System', icon('x'))))
        : h('span', { class: 'dim' }, 'None · mute an app from the bell')),
      kvf('Live', h('span', { class: 'row' }, h('span', { class: 'dot ' + (CH.live ? 'ok' : 'warn') }), h('span', { class: 'dim' }, CH.live ? 'Connected: notifications and app changes arrive as they happen' : 'Polling every 20s'))),

      h('div', { class: 'lbl sec', id: 'set-launcher' }, 'Launcher'),
      kvf('Hidden', p.hidden.length ? h('span', { class: 'row', style: { flexWrap: 'wrap' } }, p.hidden.map(d => h('button', { class: 'btn', title: 'Show again', onclick: () => { p.hidden = p.hidden.filter(x => x !== d); commit(); } }, appIcon(d, 'sm'), (appInfo(d) || {}).title || d, icon('x'))))
        : h('span', { class: 'dim' }, 'None · ' + (TOUCH.matches ? 'long-press' : 'right-click') + ' a launcher tile to hide it')),
      kvf('Open at login', h('span', { class: 'row', style: { flexWrap: 'wrap' } },
        p.autostart.map(k => h('button', { class: 'btn', title: 'Remove', onclick: () => { p.autostart = p.autostart.filter(x => x !== k); commit(); } }, appIcon(k, 'sm'), (appInfo(k) || {}).title || k, icon('x'))),
        (() => {
          const sel = h('select', { class: 'inp', onchange: e => { if (e.target.value) { p.autostart = [...p.autostart, e.target.value]; commit(); } } },
            h('option', { value: '' }, '+ add'), [...Object.keys(SYS).map(k => appInfo('sys:' + k)), ...S.desks.filter(launchable).map(d => appInfo(d.desk))].filter(a => !p.autostart.includes(a.key)).map(a => h('option', { value: a.key }, a.title)));
          return sel;
        })())),
      kvf('Install', h('span', { class: 'row' }, h('button', { class: 'btn', onclick: installApp }, icon('pop'), 'Install Vantage as an app'), h('span', { class: 'dim' }, matchMedia('(display-mode: standalone)').matches ? 'Running installed' : 'Own window, no browser tabs'))),

      h('div', { class: 'lbl sec' }, 'Widgets'),
      h('div', { class: 'row', style: { flexWrap: 'wrap' } }, Object.values(widgetChoices()).flat().map(c => h('button', { class: 'btn', title: c.desk ? 'From %' + c.desk : null, onclick: c.on }, icon('plus'), c.label + (c.has ? ' ✓' : '')))),
      h('div', { class: 'row', style: { marginTop: '6px' } }, inMobile() ? h('button', { class: 'btn', onclick: () => editHome(true) }, 'Edit home layout') : null, h('button', { class: 'btn', onclick: () => { L.widgets = defWidgets(); for (const d of Object.values(L.devices || {})) d.wpos = {}; commit(); } }, 'Reset widget layout'), h('button', { class: 'btn', onclick: () => { L.welcomed = false; welcome(); } }, 'Show welcome')),

      h('div', { class: 'lbl sec' }, 'Taskbar'),
      L.pinned.map((k, i) => { const a = appInfo(k); return h('div', { class: 'f' }, h('span', null, appIcon(k, 'sm')), h('span', { class: 'row' }, h('span', { class: 'grow' }, a ? a.title : k + ' (missing)'),
        h('button', { class: 'btn ib', disabled: i === 0, onclick: () => { L.pinned.splice(i - 1, 0, L.pinned.splice(i, 1)[0]); commit(); } }, '↑'),
        h('button', { class: 'btn ib', onclick: () => { L.pinned.splice(i, 1); commit(); } }, icon('x')))); }),

      h('div', { class: 'lbl sec', id: 'set-home' }, 'Home page'),
      homeEl,

      h('div', { class: 'lbl sec', id: 'set-screens' }, 'Screens'),
      h('div', { class: 'faint', style: { fontSize: '11px', marginBottom: '6px' } }, 'Each screen size keeps its own open windows, window sizes and widget spots. Everything else is shared.'),
      Object.entries(L.devices || {}).map(([k, d]) => h('div', { class: 'f' }, h('span', { class: 'mono' }, k.replace('x', ' × ')), h('span', { class: 'row' },
        h('span', { class: 'dim grow' }, `${(d.windows || []).length} windows · ${Object.keys(d.geo || {}).length} app sizes` + (k === DEVKEY ? ' · this screen' : '')),
        k !== DEVKEY ? h('button', { class: 'btn', onclick: () => { delete L.devices[k]; commit(); } }, 'Forget') : null))),

      h('div', { class: 'lbl sec' }, 'Layout'),
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: () => { const b = new Blob([JSON.stringify(S.L, null, 2)], { type: 'application/json' }); const a = h('a', { href: URL.createObjectURL(b), download: 'vantage-layout.json' }); a.click(); } }, 'Export'),
        h('button', { class: 'btn', onclick: () => { const f = h('input', { type: 'file', accept: 'application/json' }); f.onchange = async () => { try { const j = JSON.parse(await f.files[0].text()); if (!j || j.v !== 1) throw 0; S.L = Object.assign(defLayout(), j); saveLayout(); setTimeout(() => location.reload(), 900); } catch { toast('Not a vantage layout', 'bad'); } }; f.click(); } }, 'Import'),
        h('button', { class: 'btn danger', onclick: async () => { if (!await confirmAct('Reset the whole desktop (windows, widgets, pins, clocks, notes)?')) return; S.L = defLayout(); S.L.widgets = defWidgets(); [...WM.wins.values()].forEach(closeWin); commit(); } }, 'Reset everything')),
      h('div', { class: 'faint mono', style: { marginTop: '18px' } }, 'vantage · layout saved on your ship · ' + (JSON.stringify(S.L).length / 1024).toFixed(1) + ' kB')));
    const sec = w.opts && w.opts.sec;
    at();
    if (sec && jump === true) { // scroll only the pane: scrollIntoView would also scroll the desktop behind it
      const el = $('#set-' + sec, pane), sc = el && el.closest('.scroll');
      if (sc) sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 6;
    }
  };
  w.onOpts = o => { w.opts = o; draw(true); };
  draw(true);
  const offs = [on('desks', () => draw()), on('wall', () => draw()), on('shuffle', drawInfo)];
  return () => offs.forEach(f => f());
};

/* ================= mobile ================= */
const isMobile = () => innerWidth < 760 || (matchMedia('(pointer: coarse)').matches && innerWidth < 1000);
function goHome() { closePop(); closeLauncher(); focusWin(null); saveLayout(); }
/* the home page is sections (apps, system, widgets) in the user's order. they stay
   in the document between draws, so app widgets' frames don't reload */
const SECTIONS = { apps: 'Apps', system: 'System', widgets: 'Widgets' };
const HOME = { edit: false, pick: null, els: null };
function homePref() {
  const p = S.L.prefs, hp = p.home = p.home || {}; // the same object every time: callers write to it
  for (const k of ['order', 'off', 'apps', 'system']) hp[k] = hp[k] || [];
  hp.dirs = hp.dirs || {};
  hp.order = [...new Set([...hp.order.filter(k => SECTIONS[k]), ...Object.keys(SECTIONS)])];
  return hp;
}
function editHome(yes) {
  if (yes) goHome();
  HOME.edit = yes; HOME.pick = null;
  document.body.classList.toggle('hedit', yes);
  renderMobile();
  if (yes) $('#mhome').scrollTop = 0;
}
function renderMobile(rebuild) {
  const m = $('#mhome'); if (!m || !S.L) return;
  const anyOpen = WM.focus && !WM.focus.min;
  $('#start').classList.toggle('on', !anyOpen);
  if (anyOpen && HOME.edit) { HOME.edit = false; HOME.pick = null; document.body.classList.remove('hedit'); }
  m.style.display = anyOpen ? 'none' : '';
  if (!HOME.els) {
    HOME.els = Object.fromEntries(Object.keys(SECTIONS).map(k => [k, h('div', { class: 'hsec', 'data-s': k }, h('div', { class: 'hh' }), h('div', { class: k === 'widgets' ? 'mw' : 'lgrid', 'data-sec': k }))]));
    HOME.bar = h('div', { class: 'hbar' });
    m.append(HOME.bar);
    rebuild = true;
  }
  const hp = homePref(), box = HOME.els.widgets.lastChild;
  // widgets: only when the set changed, and never under someone typing a note
  if (rebuild && !(box.contains(document.activeElement) && document.activeElement.matches('textarea'))) {
    $$('.wdg', box).forEach(e => (e._off || []).forEach(f => f()));
    clear(box, S.L.prefs.widgets ? S.L.widgets.map(wd => widgetEl(wd, true)) : null);
  }
  if (anyOpen) return;
  const top = m.scrollTop, list = launchItems();
  const save = () => { saveLayout(); renderMobile(); };
  const items = { apps: withDirs('apps', list.apps.filter(a => !S.L.prefs.hidden.includes(a.desk))), system: withDirs('system', list.sys) };
  const tap = (sec, a) => { // editing: pick one up, then tap where it goes
    if (!HOME.pick || HOME.pick.sec !== sec) HOME.pick = { sec, key: a.key };
    else if (HOME.pick.key === a.key) HOME.pick = null;
    else {
      const ks = items[sec].map(x => x.key), to = ks.indexOf(a.key), from = ks.indexOf(HOME.pick.key);
      if (from >= 0) ks.splice(to, 0, ks.splice(from, 1)[0]);
      HOME.pick = null; return saveOrder(sec, ks);
    }
    renderMobile();
  };
  const tile = (sec, a) => {
    if (a.dir) { const t = dirTile(a, HOME.edit ? () => tap(sec, a) : null); t.classList.toggle('sel', !!HOME.pick && HOME.pick.key === a.key); return t; }
    return h('button', { class: 'lt' + (HOME.pick && HOME.pick.key === a.key ? ' sel' : ''), 'data-k': a.key, onclick: () => HOME.edit ? tap(sec, a) : openApp(a.key), oncontextmenu: e => { e.preventDefault(); if (!HOME.edit) tileMenu(a, e.clientX, e.clientY); } },
      appIcon(a.key, 'big'), h('span', { class: 'n' }, a.title), badge(a));
  };
  const shift = (k, n) => { const o = hp.order, i = o.indexOf(k); o.splice(i + n, 0, o.splice(i, 1)[0]); save(); };
  clear(HOME.bar, HOME.edit ? [h('span', { class: 'grow dim' }, HOME.pick ? 'Tap where it goes' : 'Hold and drag, or tap'),
    h('button', { class: 'btn', onclick: () => { HOME.pick = null; resetOrder('apps', 'system'); } }, 'A–Z'),
    h('button', { class: 'btn pri', onclick: () => editHome(false) }, 'Done')] : null);
  hp.order.forEach((k, i) => {
    const el = HOME.els[k], off = hp.off.includes(k);
    el.style.display = off && !HOME.edit ? 'none' : '';
    el.classList.toggle('off', off);
    clear(el.firstChild, HOME.edit ? [h('span', { class: 'lbl grow' }, SECTIONS[k]),
      h('button', { class: 'wb', title: 'Move up', disabled: i === 0, onclick: () => shift(k, -1) }, '↑'),
      h('button', { class: 'wb', title: 'Move down', disabled: i === hp.order.length - 1, onclick: () => shift(k, 1) }, '↓'),
      h('button', { class: 'wb' + (off ? '' : ' acc'), title: off ? 'Show' : 'Hide', onclick: () => { hp.off = off ? hp.off.filter(x => x !== k) : [...hp.off, k]; save(); } }, icon(off ? 'eyeoff' : 'check'))]
      : k === 'system' ? h('span', { class: 'lbl' }, SECTIONS[k]) : null);
    if (items[k]) clear(el.lastChild, items[k].map(a => tile(k, a)));
  });
  // moving a frame reloads it, so only when the order really changed
  if ($$('.hsec', m).map(e => e.dataset.s).join() !== hp.order.join()) m.append(...hp.order.map(k => HOME.els[k]));
  m.scrollTop = top;
  needData();
}
/* pull down at the top of the home page to refresh */
async function refreshAll() {
  emit('refresh'); tellWidgets({ vantage: 'refresh' });
  const least = new Promise(r => setTimeout(r, 500)); // long enough to see it happen
  await Promise.all([least, loadDesks().then(() => loadAppWidgets(true)), loadVitals(), loadHark(), loadPals(), syncLayout(), loadCrypto(true), loadWeather(true),
    typeof msgLoad === 'function' ? msgLoad().catch(() => { }) : null]);
}
function pullToRefresh(m) {
  const FULL = 64, tip = $('#ptr');
  let y0 = null, x0 = 0, d = 0, busy = false;
  const show = (px, spin) => { tip.style.transform = `translate(-50%, ${px - 40}px) rotate(${px * 4}deg)`; tip.style.opacity = px ? Math.min(1, px / FULL) : 0; tip.classList.toggle('go', px >= FULL || !!spin); tip.classList.toggle('spin', !!spin); };
  m.addEventListener('touchstart', e => { d = 0; y0 = !busy && !HOME.edit && e.touches.length === 1 && m.scrollTop <= 0 && !e.target.closest('textarea') ? e.touches[0].clientY : null; x0 = e.touches[0].clientX; }, { passive: true });
  m.addEventListener('touchmove', e => {
    if (y0 === null) return;
    const dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
    if (!d && (dy < 0 || dx > Math.abs(dy))) { y0 = null; return; }
    if (popEl || LP.eat) { y0 = null; d = 0; show(0); return; } // became a long press
    d = Math.min(90, Math.max(0, dy) * .5);
    if (d > 2 && e.cancelable) e.preventDefault();
    show(d);
  }, { passive: false });
  const end = async e => {
    if (y0 === null) return; y0 = null;
    if (d < FULL || e.type === 'touchcancel') { d = 0; return show(0); }
    d = 0; busy = true; letGo(); show(FULL, true);
    try { await refreshAll(); } finally { busy = false; show(0); }
  };
  m.addEventListener('touchend', end); m.addEventListener('touchcancel', end);
}
/* ---- back (Android's button, iOS's edge swipe) ----
   each thing on screen that back should close owns one history entry: a menu, the
   launcher, a file or conversation inside an app, the app itself. closing something
   by hand leaves its entry behind; those are skipped when back reaches them */
const BACK = { n: (history.state && history.state.vantage) || 0 };
function layers() {
  const out = [], w = WM.focus && !WM.focus.min ? WM.focus : null;
  if (w) out.push(goHome, ...(w.layers ? w.layers() : []));
  else if (HOME.edit) out.push(() => editHome(false));
  if (LAUNCH) out.push(closeLauncher);
  if (DIR) out.push(closeDir);
  if (popEl) out.push(closePop);
  return out;
}
function markBack() { // after a tap: browsers ignore entries added without one
  if (!inMobile() || FRAMED || !S.L) return;
  for (const n = layers().length; BACK.n < n;) history.pushState({ vantage: ++BACK.n }, '');
}
for (const ev of ['click', 'pointerup']) document.addEventListener(ev, () => setTimeout(markBack, ev === 'click' ? 0 : 60), true);
addEventListener('popstate', e => {
  const n = (e.state && e.state.vantage) || 0, was = BACK.n;
  BACK.n = n;
  if (!inMobile() || n >= was) return;
  let ls = layers();
  if (ls.length <= n) return history.back(); // left over from something already closed
  while (ls.length > n) { ls.pop()(); const now = layers(); if (now.length >= ls.length + 1) break; ls = now; }
});
function applyMode() {
  const mob = isMobile(), was = inMobile();
  document.body.classList.toggle('mobile', mob);
  document.body.classList.toggle('touch', TOUCH.matches);
  fitKeyboard();
  if (mob !== was) {
    clear($('#start'), icon(mob ? 'home' : 'logo'));
    $('#start').classList.remove('on');
    if (S.L) { renderWidgets(); tickClocks(); }
  } else if (mob) renderMobile();
}
/* the on-screen keyboard covers the page instead of resizing it: shrink to what's visible */
function fitKeyboard() {
  const v = window.visualViewport, st = $('#root').style;
  if (!v || v.scale > 1.02) return;
  const up = inMobile() && innerHeight - v.height > 120;
  document.body.classList.toggle('kbd', up);
  st.top = up ? v.offsetTop + 'px' : ''; st.bottom = up ? 'auto' : ''; st.height = up ? v.height + 'px' : '';
}
if (window.visualViewport) for (const ev of ['resize', 'scroll']) visualViewport.addEventListener(ev, fitKeyboard);

/* ================= boot ================= */
/* framed (e.g. embedded on tylerirl.com): let the host page's background show through */
const FRAMED = (() => { try { return window.top !== window.self; } catch { return true; } })();

/* a picture behind the desktop: shrunk here, kept on the ship, so every device has it */
function setWall(w) {
  if (w === 'image' && !S.L.prefs.wallAt && !S.L.prefs.wallUrl) return pickWall();
  S.L.prefs.wall = w; applyPrefs(); saveLayout(); emit('wall');
  if (w === 'shuffle' && !S.L.prefs.wallDir) openSys('settings', { sec: 'look' }); // to choose the folder
}
const pickWall = () => h('input', { type: 'file', accept: 'image/*', onchange: e => e.target.files[0] && wallFrom(e.target.files[0]) }).click();
async function shrink(blob) {
  const bm = await createImageBitmap(blob), k = Math.min(1, 2560 / Math.max(bm.width, bm.height));
  const cv = h('canvas', { width: Math.round(bm.width * k), height: Math.round(bm.height * k) });
  const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(bm, 0, 0, cv.width, cv.height); bm.close();
  return new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('not an image')), 'image/jpeg', .87));
}
async function wallFrom(blob) {
  try {
    const out = await shrink(blob);
    const r = await req(API + '/wall', { method: 'POST', body: out, headers: { 'content-type': 'image/jpeg' } });
    if (!r.ok) throw new Error('http ' + r.status);
    Object.assign(S.L.prefs, { wallAt: Date.now(), wallUrl: null }); setWall('image');
  } catch (e) { toast('Could not use that picture: ' + (e.message || 'not an image'), 'bad'); }
}

/* ================= shuffled wallpaper =================
   pictures from a folder: one in the ship's bucket (every device follows it), or one
   on this computer, copied into the browser because pages can't keep a folder open.
   the picture showing is per device, and shared by its tabs through localStorage */
const SHUF = (() => {
  const MAX = 300, KEY = 'vantage-wall', P = () => S.L.prefs, on = () => P().wall === 'shuffle' && !!P().wallDir;
  const id = () => { const d = P().wallDir; return d ? d.at + ':' + (d.bucket || '') + '/' + (d.prefix || '') + (d.t || '') : ''; };
  const every = () => +P().wallEvery || 30;
  let files = [], from = '', listed = 0, cur = '', curFrom = '', url = '', tint = '', busy = false, again = false, wait = 0, note = '', live = '', tw = 0;
  const say = x => { note = x; emit('shuffle'); };
  const mem = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const keep = o => { try { localStorage.setItem(KEY, JSON.stringify({ ...mem(), ...o })); } catch { } };

  /* the browser's copies: pics (this computer's folder), and the last one shown, to start with */
  let dbp; const db = () => dbp || (dbp = new Promise((ok, no) => { const q = indexedDB.open('vantage-walls', 1); q.onupgradeneeded = () => { q.result.createObjectStore('pics'); q.result.createObjectStore('last'); }; q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }));
  const idb = async (store, mode, f) => { const t = (await db()).transaction(store, mode), q = f(t.objectStore(store)); return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error || new Error('storage is full')); }); };

  /* a picture's main colour, brightened to work as the accent. the hue most of the
     colourful pixels share wins; a grey picture gives a pale grey */
  async function colour(blob) {
    const bm = await createImageBitmap(blob), n = 64, cv = h('canvas', { width: n, height: n }), g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(bm, 0, 0, n, n); bm.close();
    const d = g.getImageData(0, 0, n, n).data, bins = [...Array(24)].map(() => [0, 0, 0, 0]); let all = 0;
    for (let i = 0; i < d.length; i += 4) {
      const c = [d[i], d[i + 1], d[i + 2]], w = ((Math.max(...c) - Math.min(...c)) / 255) ** 1.5; all += w;
      const b = bins[Math.floor(rgbHsl(c)[0] / 15) % 24]; b[3] += w; c.forEach((x, k) => { b[k] += x * w; });
    }
    if (all / (n * n) < .012) return '#d5dade';
    const near = i => bins[i][3] + (bins[(i + 1) % 24][3] + bins[(i + 23) % 24][3]) / 2, top = bins.map((_, i) => i).sort((a, b) => near(b) - near(a))[0], b = bins[top];
    const [hu, sa] = rgbHsl([0, 1, 2].map(k => b[k] / b[3])), s = clamp(sa * 1.15, 45, 92) / 100, l = .7, a = s * Math.min(l, 1 - l);
    return '#' + [0, 8, 4].map(k => { const q = (k + hu / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(q - 3, 9 - q, 1)))).toString(16).padStart(2, '0'); }).join('');
  }
  const accent = () => on() && url && P().wallTint !== false ? live || tint || P().accent : P().accent;
  function glide(to) { // ease the theme over with the picture
    const a = hexRgb(accent()), b = hexRgb(to), slow = moves(), t0 = Date.now(); clearInterval(tw); tint = to;
    const step = () => {
      const k = slow ? Math.min(1, (Date.now() - t0) / 1000) : 1;
      live = k < 1 ? '#' + a.map((x, i) => Math.round(x + (b[i] - x) * k).toString(16).padStart(2, '0')).join('') : '';
      if (k === 1) { clearInterval(tw); $$('.accin').forEach(e => { e.value = accent(); }); LOADER.tint(hexRgb(accent()), P().motion !== false, P().light); }
      applyTheme(accent(), !!P().light, k < 1);
    };
    if (P().wallTint === false) return void (live = '');
    tw = setInterval(step, 80); step();
  }
  const moves = () => P().motion !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches;

  async function list() {
    const d = P().wallDir, me = id();
    if (from === me && files.length && Date.now() - listed < 10 * 60e3) return;
    let fs = [];
    if (d.at === 'device') fs = await idb('pics', 'readonly', s => s.getAllKeys());
    else {
      while (document.readyState !== 'complete') await new Promise(r => setTimeout(r, 100)); // storage.js comes after us
      const c = { ...await loadS3(), currentBucket: d.bucket }; let next = '';
      if (!s3Ready(c)) throw new Error('No bucket set up');
      do { const r = await s3List(c, d.prefix, next); fs.push(...r.files.filter(f => isPic(f.key) && f.size < 30e6).map(f => f.key)); next = r.next; } while (next && fs.length < 2000);
    }
    if (me !== id()) return list(); // changed while we looked
    files = fs; from = me; listed = Date.now();
  }
  async function get(key) {
    const d = P().wallDir;
    if (d.at === 'device') { const b = await idb('pics', 'readonly', s => s.get(key)); if (!b) throw new Error('gone'); return b; }
    const src = presign({ ...await loadS3(), currentBucket: d.bucket }, 'GET', { key });
    let r; try { r = await fetch(src); } catch { } // the bucket may not let pages read it: then the ship fetches it
    if (!r || !r.ok) r = await req(API + '/s3', { method: 'POST', body: JSON.stringify({ method: 'GET', url: src }), headers: { 'content-type': 'application/json' } });
    if (!r.ok) throw new Error('http ' + r.status);
    return shrink(new Blob([await r.arrayBuffer()], { type: 'image/' + key.split('.').pop().toLowerCase().replace('jpg', 'jpeg') }));
  }
  async function show(key, blob, tn) {
    const me = id(), had = !!blob;
    blob = blob || await get(key); tn = tn || await colour(blob);
    const u = URL.createObjectURL(blob); try { await tryImage(u); } catch (e) { URL.revokeObjectURL(u); throw e; }
    if (me !== id() || !on()) return URL.revokeObjectURL(u);
    const wall = $('#wall'), old = url, was = wall.style.backgroundImage, a = accent(); live = a;
    if (old && was && moves()) { const f = h('div', { class: 'wfade', style: { backgroundImage: was } }); wall.prepend(f); requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('out'))); setTimeout(() => f.remove(), 1400); }
    if (old) setTimeout(() => URL.revokeObjectURL(old), 1500);
    url = u; cur = key; curFrom = me; paintWall(); glide(tn); keep({ tint: tn }); say('');
    if (!had) idb('last', 'readwrite', s => s.put({ from: me, key, blob, tint: tn }, 'last')).catch(() => { });
  }
  async function next() {
    if (!on()) return; if (busy) return void (again = true);
    busy = true; wait = 0;
    try {
      await list();
      const m = mem(); let seen = new Set(m.from === from ? m.seen || [] : []);
      for (let i = 0; i < 5; i++) { // past any that won't open
        let left = files.filter(f => !seen.has(f) && f !== cur);
        if (!left.length) { seen = new Set(); left = files.filter(f => f !== cur || files.length === 1); } // been through them all
        if (!left.length) break;
        const key = left[Math.floor(Math.random() * left.length)]; seen.add(key);
        keep({ from, key, at: Date.now(), seen: [...seen] });
        try { await show(key); return; } catch { }
      }
      drop(files.length ? 'Those pictures wouldn’t open' : P().wallDir.at === 'device' ? 'No pictures on this device' : 'No pictures in that folder');
    } catch (e) { drop(e.message || 'Could not read the folder'); }
    finally { busy = false; if (again) { again = false; next(); } }
  }
  function drop(why) { // keep what's showing unless it belongs to another folder
    wait = Date.now() + 5 * 60e3; files = [];
    if (curFrom !== id() && url) { URL.revokeObjectURL(url); url = cur = tint = live = ''; clearInterval(tw); applyTheme(accent(), !!P().light); paintWall(); }
    say(why);
  }
  async function tick() {
    if (!on() || busy || document.hidden || SAVER.on || Date.now() < wait) return;
    const m = mem(), due = m.from !== id() || !m.key || Date.now() - m.at >= every() * 60e3;
    if (due && (url || m.from !== id())) return next();
    if (cur === m.key && curFrom === m.from) return;
    busy = true; let ok = false; // starting up, or another tab moved on
    try { const l = await idb('last', 'readonly', s => s.get('last')).catch(() => null); await (l && l.from === m.from && l.key === m.key ? show(l.key, l.blob, l.tint) : show(m.key)); ok = true; } catch { }
    busy = false; if (!ok || again) { again = false; next(); } else if (due) tick(); else list().then(() => say('')).catch(() => { });
  }
  function use(d) { P().wallDir = d; wait = 0; setWall('shuffle'); }
  /* phones can't choose a folder, so there it's any number of pictures */
  const pick = () => { const q = h('input', { type: 'file', multiple: true, accept: 'image/*', onchange: () => copy([...q.files]) }); if (!inMobile() && 'webkitdirectory' in q) q.webkitdirectory = true; q.click(); };
  async function copy(fs) {
    fs = fs.filter(f => f.type.startsWith('image/') || isPic(f.name)); if (!fs.length) return toast('No pictures in that folder', 'bad');
    const n = fs.length; if (n > MAX) { for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [fs[i], fs[j]] = [fs[j], fs[i]]; } fs = fs.slice(0, MAX); }
    let did = 0, bad = 0, full = '';
    for (const f of fs) {
      let b; try { b = await shrink(f); } catch { bad++; continue; }
      try { await idb('pics', 'readwrite', s => { if (!did) s.clear(); return s.put(b, f.webkitRelativePath || f.name); }); } catch (e) { full = e.message || 'storage is full'; break; }
      if (!did++) use({ at: 'device', t: Date.now() });
      say(`Copying ${did} / ${fs.length}`);
    }
    listed = 0; await list().catch(() => { }); say('');
    if (!did) return toast('Could not use those pictures' + (full && ': ' + full), 'bad');
    toast(`${did} pictures to shuffle` + (n > MAX ? `, picked from ${n}` : '') + (bad ? ` · ${bad} wouldn’t open` : '') + (full ? ' · the browser has no room for more' : ''), 'ok');
  }
  const info = () => { const d = P().wallDir; return note || (!d ? '' : (d.at === 'device' ? '' : (d.prefix || d.bucket) + ' · ') + (from === id() && files.length ? files.length + ' pictures' : '')); };
  setInterval(() => { if (S.L) tick(); }, 15000);
  document.addEventListener('visibilitychange', () => { if (S.L) tick(); });
  return { on, url: () => on() ? url : '', accent, every, next, tick, use, pick, copy, colour, info };
})();

/* ================= isoline wallpaper =================
   hairline contours of a slowly warping noise field, tinted by the accent */
const WALL = (() => {
  let cv, gl, prog, raf = 0, on = false, anim = true, col = [139, 233, 253], pale = false, t0 = performance.now(), last = 0, uRes, uTime, uA, uB, uBg;
  const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uBg;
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
  o = vec4(uBg + (c - uBg) * (line + glow) * (.25 + .75 * fade) * pulse * vig * (uBg.x > .5 ? .5 : .95), 1.);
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
    [uRes, uTime, uA, uB, uBg] = ['uRes', 'uTime', 'uA', 'uB', 'uBg'].map(n => gl.getUniformLocation(prog, n));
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
    const a = col.map(x => x / 255), b = pale ? [.42, .255, .77] : [0.741, 0.576, 0.976], bg = pale ? [.914, .933, .945] : [0, 0, 0]; // accent → dracula violet, like the site
    gl.uniform3f(uA, ...a); gl.uniform3f(uB, ...b); gl.uniform3f(uBg, ...bg);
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
    color(rgb, light) { col = rgb; pale = !!light; if (on) { last = 0; kick(); } },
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
      h('button', { class: 'feed', id: 'feed', title: 'Ship log', onclick: e => feedPanel(e.currentTarget) }),
      h('div', { class: 'tray', id: 'tray' })),
    h('div', { id: 'work', oncontextmenu: deskMenu },
      h('div', { id: 'wall' }, h('span', { class: 'mark', style: { left: '12px', bottom: '8px' }, id: 'wallmark' }, 'VANTAGE')),
      h('div', { id: 'widgets' }),
      h('button', { class: 'feed', id: 'mfeed', title: 'Ship log', onclick: e => feedPanel(e.currentTarget) }),
      h('div', { id: 'mhome' }),
      h('div', { id: 'ptr' }, icon('refresh')),
      h('div', { id: 'wins' }),
      h('div', { id: 'snap' })),
    h('div', { id: 'bar' },
      h('button', { id: 'start', title: 'Launcher (Ctrl K)', onclick: () => inMobile() ? goHome() : openLauncher() }, icon(isMobile() ? 'home' : 'logo')),
      h('div', { class: 'tsep' }),
      h('div', { id: 'tasks' }),
      h('div', { class: 'sp' }),
      h('button', { id: 'showdesk', title: 'Show desktop', onclick: showDesktop })),
    h('div', { id: 'toasts' }));
  pullToRefresh($('#mhome')); sortable($('#mhome'));
}
/* first visit: a short tour */
function welcome() {
  const done = () => { S.L.welcomed = true; saveLayout(); scrim.remove(); card.remove(); };
  const k = (keys, what) => h('div', { class: 'wk' }, h('span', { class: 'kbd' }, keys), h('span', null, what));
  const scrim = h('div', { id: 'scrim', onclick: done });
  const card = h('div', { id: 'welcome' },
    h('div', { class: 'wt' }, h('img', { src: BASE + '/icon.svg', width: 34, height: 34 }), h('div', null, h('div', { class: 'head' }, 'Welcome to Vantage'), h('div', { class: 'dim' }, 'A desktop for your ship'))),
    h('div', { class: 'wks' }, inMobile() ? [
      k('Tap', 'an app to open it; the home button brings you back'),
      k('Long-press', 'apps, the taskbar and the background for more'),
      k('Title bar', 'tap it to reload, pin or open the app in a tab'),
      k('Pull down', 'on the home page to refresh; long-press it to change the layout'),
      k('Search', 'apps and system tools, or type ~ship to browse its apps'),
      k('Bell', 'notifications by app; mute noisy ones or turn on do not disturb')] : [
      k('Ctrl K', 'Launcher: apps, system tools, or type ~ship to browse its apps'),
      k('Drag', 'a window to an edge or corner to snap it; to the top to maximize'),
      k('Right-click', 'taskbar, launcher tiles and the desktop for more'),
      k('Alt+Shift', '+ arrows snap the focused window · +M minimize · +W close'),
      k('Pin', 'apps to the taskbar; drag pins to reorder'),
      k('Bell', 'notifications by app; mute noisy ones or turn on do not disturb'),
      k('···', 'on an app: inspect its files, history, agents and access')]),
    h('div', { class: 'dim', style: { fontSize: '11px', margin: '10px 0 14px' } },
      'Vantage talks only to your ship. Weather and market widgets need outside data and stay off until you allow it. Windows remember their size per app and per screen.'),
    h('div', { class: 'row' },
      S.installPrompt ? h('button', { class: 'btn', onclick: installApp }, icon('pop'), 'Install as app') : null,
      h('span', { class: 'grow' }),
      h('button', { class: 'btn pri', onclick: done }, 'Get started')));
  $('#work').append(scrim, card);
}
async function boot() {
  shell();
  applyMode();
  document.body.classList.toggle('framed', FRAMED);
  // layout: agent first, local cache as fallback (and to paint quickly)
  let L = null;
  try { L = JSON.parse(localStorage.getItem('vantage-layout') || 'null'); } catch { }
  try { const r = await api('/layout'); if (r) L = typeof r === 'string' ? JSON.parse(r) : r; } catch { }
  BOOT.say('layout'); 
  S.L = Object.assign(defLayout(), L || {});
  S.L.prefs = Object.assign(defLayout().prefs, S.L.prefs || {});
  savedAt = S.L.at || 0;
  if (!(S.L.prefs.theme >= 3)) Object.assign(S.L.prefs, { theme: 3, accent: DEF_ACCENT, wall: 'isoline', motion: true }); // move older desktops onto the tylerirl theme
  applyPrefs();
  await Promise.all([
    loadDesks().then(() => BOOT.say(S.desks.length + ' desks')),
    loadVitals().then(() => { if (S.vitals) { BOOT.say(shortShip(S.vitals.ship)); BOOT.say(S.vitals.kernel.join(' ')); } }),
  ]);
  // the ship can answer before the scripts after this one (messages, terminal...) are in
  if (document.readyState === 'loading') await new Promise(r => document.addEventListener('DOMContentLoaded', r));
  if (!L) { S.L.widgets = defWidgets(); saveLayout(); }
  S.L.pinned = S.L.pinned.filter(k => k.startsWith('sys:') || S.byDesk[k]);
  renderWidgets(); renderTasks(); renderTray(); loadAppWidgets();
  if (S.vitals) $('#wallmark').textContent = 'VANTAGE · ' + S.vitals.ship.toUpperCase() + ' · ' + S.vitals.kernel.join(' ').toUpperCase();
  // restore windows
  let fw = null;
  for (const s of dev().windows) {
    if (s.kind === 'app' && !(S.byDesk[s.desk] && S.byDesk[s.desk].zest === 'live')) continue;
    if (s.kind !== 'app' && !VIEWS[s.kind]) continue;
    const w = openWin({ ...s, restoring: true });
    if (s.focus) fw = w;
  }
  // apps set to open at login (once per browser session)
  if (!sessionStorage.getItem('vantage-autostarted')) {
    sessionStorage.setItem('vantage-autostarted', '1');
    for (const k of S.L.prefs.autostart) {
      const open = [...WM.wins.values()].some(w => appKey(w) === k);
      if (!open && (k.startsWith('sys:') ? SYS[k.slice(4)] : S.byDesk[k] && S.byDesk[k].zest === 'live')) fw = openApp(k) || fw;
    }
  }
  focusWin(fw || (inMobile() ? null : topWin()));
  applyMode();
  if (!S.L.welcomed) welcome();
  loadHark(); loadAllies(); loadPals();
  // live: %hark and %docket push changes; polling below is the fallback
  CH.watch('hark', '/ui', onHark);
  CH.watch('docket', '/charges', debounce(loadDesks, 600));
  CH.start();
  on('live', renderTray);
  on('pals', renderTray);
  on('hark', () => { renderTasks(); if (inMobile()) renderMobile(); });
  on('desks', () => { loadAppWidgets(); renderTasks(); renderAppName(); redrawApps(); for (const w of WM.wins.values()) w.titleEl.textContent = winTitle(w); });
  on('hark', renderTray); on('vitals', renderTray);
  startFeed(); PUSH.check();
  setInterval(tickClocks, 1000);
  setInterval(loadVitals, 10000);
  setInterval(() => { if (!CH.live) loadDesks(); }, 20000);
  setInterval(() => { if (CH.live) loadDesks(); }, 90000);
  setInterval(() => { if (!CH.live) loadHark(); }, 20000);
  setInterval(() => { if (CH.live) loadHark(); }, 120000);
  setInterval(() => { if (!document.hidden && PALS.ok) checkPals(); }, 5 * 60e3);
  setInterval(syncLayout, 15000);
  setInterval(needData, 60000);
  addEventListener('resize', debounce(() => { for (const w of WM.wins.values()) { w.loose = false; place(w); } applyMode(); }, 80));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadVitals(); loadHark(); loadDesks(); } });
  addEventListener('beforeunload', e => { if ([...WM.wins.values()].some(w => w.dirty && w.dirty())) e.preventDefault(); });
  addEventListener('beforeunload', () => { persistWindows(); try { localStorage.setItem('vantage-layout', JSON.stringify(S.L)); } catch { } });
}
boot().finally(BOOT.done);
