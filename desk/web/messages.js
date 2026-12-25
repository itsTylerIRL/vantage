/* Messages: DMs, group DMs and group channels (chat, notebook, gallery) on
   Tlon's agents (%chat, %channels, %activity, %groups, %contacts). Everything
   goes through the agents' own JSON scries and pokes, so it stays in sync
   with the Tlon apps. Loaded after app.js, whose helpers it uses. */
'use strict';

SYS.messages = { title: 'Messages', icon: 'msg', w: 1100, h: 700 };
/* Vantage's own channel, in a public group, as an app of its own: one conversation, no list.
   for development, another one:  localStorage['vantage-chat'] = '~nec/some-group chat/~nec/some-chat' */
const VCHAT = (() => { let s = ''; try { s = localStorage.getItem('vantage-chat'); } catch { } const [group, nest] = (s || '~nosfyl/v1qudv4m chat/~nosfyl/vd32ccg').split(' '); return { group, nest }; })();
SYS.chat = { title: 'Vantage Chat', icon: 'talk', w: 560, h: 640 };

const M = {
  ready: false, loading: null,
  groups: {},      // flag -> group (meta, channels, sections, section-order)
  dms: [], clubs: {}, dmInvites: [], groupInvites: {},
  pins: [],        // convo keys and group flags kept on top, shared with the Tlon apps
  heads: {},       // convo key -> { recency, latest }
  unread: {},      // convo key -> count (from %activity)
  loud: {},        // the same, only what its alert setting lets through
  vol: {},         // source -> alert settings, shared with the Tlon apps
  contacts: {},    // ~ship -> { nickname, avatar, bio, status }: everyone the ship has a profile for
  first: {},       // convo key -> where its unread messages start
  threads: {},     // convo key -> { thread: { n, source } }: unread replies, which the ship counts apart from the messages
  cites: {},       // quoted posts, by nest and id
  convos: {},      // convo key -> { posts: Map(id -> post), older, loaded }
  out: {},         // convo key -> messages on their way: shown until the ship has them, or kept if they didn't go
  open: new Set(), // keys open in a window: kept fresh, marked read
};
const QUICK = ['👍', '❤️', '😂', '🔥', '👀', '🎉', '🙏', '😮'];
const our = () => S.vitals && S.vitals.ship;

/* ---------- keys ----------
   channel: its nest (chat/~host/name, diary/..., heap/...)
   dm: ~ship · group dm: club id (0v...) */
const kindOf = k => k.startsWith('chat/') ? 'chat' : k.startsWith('diary/') ? 'diary' : k.startsWith('heap/') ? 'heap' : k.startsWith('~') ? 'dm' : 'club';
const isChan = k => /^(chat|diary|heap)\//.test(k), isFlag = k => /^~[a-z-]+\//.test(k); // a group
const KICON = { chat: '#', diary: '≡', heap: '▦', dm: '@', club: '⁂' };

/* @ud with dots, and @da from unix ms: how %chat names a new message */
const dots = n => { const s = n.toString(); let o = ''; for (let i = s.length; i > 0; i -= 3) o = s.slice(Math.max(0, i - 3), i) + (o ? '.' + o : ''); return o; };
const DA_UNIX = 170141184475152167957503069145530368000n;
const daOf = ms => dots(DA_UNIX + (BigInt(ms) * (1n << 64n)) / 1000n);
const uvOf = n => '0v' + n.toString(32).replace(/\B(?=(.{5})+$)/g, '.'); // @uv, dotted as the ship's parser wants it
const unDot = s => BigInt(String(s).replace(/\./g, '') || '0');

/* ---------- names ---------- */
function nick(ship) { const c = M.contacts[ship]; return (c && c.nickname) || shortShip(ship); }
function groupOf(nest) { for (const [f, g] of Object.entries(M.groups)) if (g.channels && g.channels[nest]) return f; return null; }
function convoTitle(k) {
  const kd = kindOf(k);
  if (kd === 'dm') return k === our() ? nick(k) + ' (you)' : nick(k);
  if (kd === 'club') {
    const c = M.clubs[k] || {};
    if (c.meta && c.meta.title) return c.meta.title;
    const ppl = (c.team || []).concat(c.hive || []).filter(s => s !== our());
    return ppl.length ? ppl.map(nick).slice(0, 3).join(', ') + (ppl.length > 3 ? ` +${ppl.length - 3}` : '') : 'Group DM';
  }
  const g = M.groups[groupOf(k)], c = g && g.channels[k];
  return (c && c.meta && c.meta.title) || (k === VCHAT.nest ? 'Vantage' : k.split('/').pop());
}
/* a profile picture, else the ship's sigil, else a letter (comets have no sigil) */
const SIG = { urls: {}, on: false };
function needSigils() {
  if (SIG.on) return; SIG.on = true;
  document.head.append(h('script', { src: '/apps/vantage/sigil.js?v=1', onload: () => { SIG.ready = true; peopleSoon(); } }));
}
function sigilUrl(ship) {
  if (ship in SIG.urls) return SIG.urls[ship];
  if (!/^~[a-z-]+$/.test(ship) || ![1, 2, 4].includes(ship.replace(/[~-]/g, '').length / 3)) return null;
  if (!SIG.ready) { needSigils(); return null; }
  let u = null;
  try { u = URL.createObjectURL(new Blob([urbitSigil({ point: ship, size: 64, foreground: '#fff', background: 'transparent', space: 'default' }).replace('viewbox', 'viewBox')], { type: 'image/svg+xml' })); } catch { }
  return SIG.urls[ship] = u;
}
const PICS = {}; // picture url -> false once it failed to load
/* a picture's address, unless it isn't one or won't load */
function goodPic(u) {
  if (!u || !/^https:\/\//.test(u) || PICS[u] === false) return null;
  if (!(u in PICS)) { PICS[u] = true; const i = new Image(); i.referrerPolicy = 'no-referrer'; i.onerror = () => { PICS[u] = false; peopleSoon(); }; i.src = u; }
  return u;
}
function picOf(ship) {
  const c = M.contacts[ship], u = c && c.avatar;
  return goodPic(u);
}
function avatar(ship, cls = '') {
  const el = h('span', { class: 'mav ' + cls, title: ship }), u = picOf(ship) || sigilUrl(ship);
  if (u) el.style.backgroundImage = `url("${u.replace(/["\\\n]/g, encodeURIComponent)}")`;
  if (!picOf(ship)) { el.style.backgroundColor = shipColor(ship); if (!u) el.textContent = ship.replace(/^~/, '').slice(0, 1).toUpperCase(); }
  return el;
}
/* names or pictures changed: draw them wherever they show */
const peopleSoon = debounce(() => { emit('msg'); for (const k of M.open) emit('msg:' + k); }, 300);

/* the card behind a name or picture */
function profile(ship, at) {
  const c = M.contacts[ship] || {}, me = ship === our(), pal = PALS.list.find(p => p.ship === ship && !p.theirs), go = f => () => { closePop(); f(); };
  const el = h('div', { class: 'pop pcard' },
    h('div', { class: 'pch' }, avatar(ship, 'xl'), h('div', { class: 'grow' }, h('div', { class: 'pcn' }, nick(ship)),
      h('button', { class: 'pcs mono', title: 'Copy', onclick: () => navigator.clipboard.writeText(ship).then(() => toast('Copied', 'ok')) }, ship), c.status ? h('div', { class: 'dim' }, c.status) : null)),
    c.bio ? h('div', { class: 'pcb' }, linkify(c.bio)) : null,
    h('div', { class: 'pca' },
      h('button', { class: 'btn pri', onclick: go(() => openConvo(ship)) }, icon('msg'), 'Message'),
      !me && S.byDesk.pals && PALS.ok ? h('button', { class: 'btn', disabled: !!pal, onclick: go(async () => { try { await CH.poke('pals', 'pals-command', { meet: { ship: ship.slice(1), in: [] } }); toast('Added to pals', 'ok'); setTimeout(loadPals, 800); } catch { toast('Not added', 'bad'); } }) }, icon('users'), pal ? (pal.mutual ? 'Pals' : 'Pending') : 'Add pal') : null,
      S.byDesk.id ? h('button', { class: 'btn', onclick: go(() => openSys('idcard', { ship })) }, icon('idcard'), 'ID') : null,
      S.byDesk.sextant && launchable(S.byDesk.sextant) ? h('button', { class: 'btn', onclick: go(() => openAt('sextant', '/apps/sextant?info#/' + ship)) }, icon('net'), 'Sextant') : null,
      !me ? h('button', { class: 'btn', onclick: go(() => openSys('center', { tab: 'get', ship })) }, icon('store'), 'Apps') : null));
  const r = at.getBoundingClientRect(); openPop(el, r.left, r.bottom + 4);
}
function shipColor(s) { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return `hsl(${x % 360} 35% 28%)`; }

/* ---------- loading ---------- */
async function msgLoad() {
  if (M.loading) return M.loading;
  M.loading = (async () => {
    const [groups, dms, clubs, heads, inv] = await Promise.all([
      scry('groups', '/v3/groups').catch(() => M.groups), // no answer: keep what we had
      scry('chat', '/dm').catch(() => M.dms),
      scry('chat', '/clubs').catch(() => M.clubs),
      scry('groups-ui', '/v4/heads').catch(() => null),
      scry('chat', '/dm/invited').catch(() => M.dmInvites),
    ]);
    M.groups = groups || {}; M.dms = dms || []; M.clubs = clubs || {}; M.dmInvites = inv || [];
    if (heads) M.heads = {};
    for (const x of (heads && heads.channels) || []) M.heads[x.nest] = x;
    for (const x of (heads && heads.dms) || []) M.heads[typeof x.whom === 'string' ? x.whom : x.whom.ship || x.whom.club] = x;
    await Promise.all([msgActivity(), msgContacts(), msgForeigns(), msgVolumes(), msgPins()]);
    M.ready = true; emit('msg');
    meet([...M.dms, ...M.dmInvites, ...Object.values(M.clubs).flatMap(c => c.team || [])]);
  })().finally(() => { M.loading = null; });
  return M.loading;
}
async function unreadThreads() { // null: this ship's Tlon can't say
  const out = {}; let l; try { l = await scry('activity', '/v4/activity/unreads'); } catch { return null; }
  for (const { source, activity: a } of l || []) {
    const t = source.thread, d = source['dm-thread'], k = t ? t.channel : d && (d.whom.ship || d.whom.club);
    const n = t ? a['notify-count'] : a.count; // a channel's count takes in only the replies you'd be told about, a DM's takes in all of them
    if (k && n) (out[k] = out[k] || {})[t ? t.key.time : d.key.id] = { n, source };
  }
  return out;
}
async function msgActivity() {
  try {
    const a = await scry('activity', '/v4/activity');
    const u = {}, at = {}, loud = {}, first = {}; let replies = false;
    for (const [src, s] of Object.entries(a || {})) {
      const n = s.count || 0;
      if (src.startsWith('ship/')) u[src.slice(5)] = n;
      else if (src.startsWith('club/')) u[src.slice(5)] = n;
      else if (src.startsWith('channel/')) u[src.slice(8)] = n;
      if (n && /^(ship|club|channel)\//.test(src)) first[src.replace(/^[a-z]+\//, '')] = s.unread === undefined ? { n } : s.unread ? { t: unDot(s.unread.time), n: s.unread.count } : null; // null: only threads are unread
      if (/^(ship|club|channel)\//.test(src) && n > ((s.unread && s.unread.count) || 0)) replies = true;
      const k = src.replace(/^[a-z]+\//, ''), l = s['notify-count'] === undefined ? n : s['notify-count'];
      if (n && l && /^(ship|club|channel)\//.test(src)) { at[k] = s.recency || 0; loud[k] = l; }
    }
    const threads = replies ? await unreadThreads() : {};
    const prev = M.loud, fresh = !M.seenActivity;
    M.unread = u; M.loud = loud; M.first = first; M.threads = threads; M.seenActivity = true;
    const last = toldAt(), direct = k => kindOf(k) === 'dm' || kindOf(k) === 'club';
    let grew = fresh
      ? (last ? Object.keys(at).filter(k => direct(k) && at[k] > last) : []) // DMs that came while Vantage was closed
      : Object.keys(at).filter(k => loud[k] > (prev[k] || 0));
    toldAt(Math.max(last, ...Object.values(at), last ? 0 : Date.now()));
    // someone new: not in the lists we loaded earlier
    if (grew.some(k => direct(k) && !isConvo(k))) await Promise.all([
      scry('chat', '/dm').then(x => { M.dms = x || []; }), scry('chat', '/clubs').then(x => { M.clubs = x || {}; }), scry('chat', '/dm/invited').then(x => { M.dmInvites = x || []; })]).catch(() => { });
    grew = grew.filter(isConvo).sort((a, b) => direct(b) - direct(a) || at[b] - at[a]);
    if (grew.length) bannerNew(grew);
  } catch { }
  emit('msg'); renderTasks(); renderTray();
}
const factOf = f => f == null ? null : typeof f === 'string' ? f : f.value != null ? f.value : null;
function setPerson(ship, con, mod) { // mod: what you changed about them yourself, which wins
  const c = { ...(con || {}), ...(mod || {}) };
  M.contacts[ship] = { nickname: factOf(c.nickname), avatar: factOf(c.avatar), bio: factOf(c.bio), status: factOf(c.status) };
}
async function msgContacts() {
  try {
    const d = await scry('contacts', '/v1/directory'); // everyone, not just saved contacts
    for (const [ship, x] of Object.entries(d || {})) setPerson(ship, x.contact, x.mod);
    M.met = M.met || new Set();
  } catch {
    try { const b = await scry('contacts', '/v1/book'); for (const [ship, e] of Object.entries(b || {})) Array.isArray(e) ? setPerson(ship, e[0], e[1]) : setPerson(ship, e); } catch { }
  }
}
/* someone we have no profile for: have %contacts follow them, as the Tlon app does */
const toMeet = new Set();
const meetSoon = debounce(() => {
  if (!M.met) return;
  const ss = [...toMeet].filter(s => !M.contacts[s] && !M.met.has(s) && s !== our()).slice(0, 60); toMeet.clear();
  if (!ss.length) return;
  ss.forEach(s => M.met.add(s));
  CH.poke('contacts', 'contact-action-1', { meet: ss }).catch(() => { });
}, 800);
const meet = ships => { for (const s of ships) if (typeof s === 'string' && s && !M.contacts[s]) toMeet.add(s); if (toMeet.size) meetSoon(); };
function onPeople(j) {
  if (!j) return;
  if (j.peer) setPerson(j.peer.who, j.peer.contact);
  else if (j.self) setPerson(our(), j.self.contact);
  else if (j.page && String(j.page.kip).startsWith('~')) setPerson(j.page.kip, j.page.contact, j.page.mod);
  else return void msgContacts().then(peopleSoon);
  peopleSoon();
}
async function msgVolumes() { try { M.vol = await scry('activity', '/v4/volume-settings') || {}; } catch { } }
/* alert levels, as Tlon's apps write them. a chat without one follows its group, then the ship's default */
const LEVELS = { loud: 'Everything', medium: 'Posts and mentions', soft: 'Mentions and replies', hush: 'Nothing' };
const EV_ON = ['post-mention', 'reply-mention', 'dm-invite', 'dm-post', 'dm-post-mention', 'dm-reply', 'dm-reply-mention', 'group-ask', 'group-invite', 'flag-post', 'flag-reply'], EV_OFF = ['reply', 'group-join', 'group-kick', 'group-role'], EV_POST = ['post', 'react', 'dm-react'];
const volMap = l => Object.fromEntries([...EV_ON, ...EV_OFF, ...EV_POST].map(e => [e, { unreads: !/react/.test(e), notify: l === 'loud' || l !== 'hush' && (EV_ON.includes(e) || l === 'medium' && EV_POST.includes(e)) }]));
function levelIn(v) {
  const es = Object.entries(v || {}).filter(([k]) => !/react|note/.test(k)); if (!es.length) return null;
  if (es.every(([, x]) => x.notify)) return 'loud'; if (es.every(([, x]) => !x.notify)) return 'hush';
  return (v.post || {}).notify && !(v.reply || {}).notify ? 'medium' : 'soft';
}
const volKey = k => k.startsWith('group:') ? 'group/' + k.slice(6) : (isChan(k) ? 'channel/' : kindOf(k) === 'dm' ? 'ship/' : 'club/') + k;
const ownLevel = k => levelIn(M.vol[volKey(k)]);
const levelOf = k => ownLevel(k) || (isChan(k) && groupOf(k) && ownLevel('group:' + groupOf(k))) || levelIn(M.vol.base) || 'medium';
async function setLevel(k, l) {
  const source = k.startsWith('group:') ? { group: k.slice(6) } : sourceOf(k), was = M.vol[volKey(k)];
  if (l) M.vol[volKey(k)] = volMap(l); else delete M.vol[volKey(k)];
  emit('msg');
  try { await CH.poke('activity', 'activity-action-1', { adjust: { source, volume: l ? volMap(l) : null } }); setTimeout(msgActivity, 600); }
  catch { if (was) M.vol[volKey(k)] = was; else delete M.vol[volKey(k)]; emit('msg'); toast('Not changed', 'bad'); }
}
function levelMenu(k, x, y, row) {
  const own = ownLevel(k), dm = !k.startsWith('group:') && !isChan(k), now = levelOf(k);
  menu(x, y, [...(row && M.unread[k] ? [{ label: 'Mark all read', icon: 'check', on: () => markAllRead(k) }, '-'] : []), { head: 'Alerts' }, ...(dm ? [['medium', 'On'], ['hush', 'Off']] : Object.entries(LEVELS)).map(([l, t]) => ({ label: t, icon: (dm ? (now === 'hush') === (l === 'hush') : own === l) ? 'check' : null, on: () => setLevel(k, dm && l === 'medium' ? null : l) })),
    dm ? null : '-', dm ? null : { label: 'Same as ' + (k.startsWith('group:') ? 'other groups' : 'the group'), icon: own ? null : 'check', on: () => setLevel(k, null) }]);
}
async function msgForeigns() {
  try { M.groupInvites = await scry('groups', '/v1/foreigns') || {}; } catch { M.groupInvites = {}; }
}
/* ---------- pins ----------
   to the top of the list: Tlon's own pins, so they're the same in its apps.
   to Vantage: an icon beside Vantage Chat, kept in the layout (prefs.convos: { k, title }) */
let pinning = 0; // ours on the way: what the ship says meanwhile is old
async function msgPins() {
  const n = pinning;
  try { const p = await scry('groups-ui', '/pins'); if (Array.isArray(p) && n === pinning && p.join() !== M.pins.join()) { M.pins = p; emit('msg'); } } catch { }
}
async function pinTop(k, yes) {
  const was = M.pins; pinning++;
  M.pins = [...was.filter(x => x !== k), ...(yes ? [k] : [])]; emit('msg');
  try { await CH.poke('groups-ui', 'ui-action', { pins: { [yes ? 'add' : 'del']: k } }); } catch { M.pins = was; emit('msg'); toast(yes ? 'Not pinned' : 'Not unpinned', 'bad'); }
  pinning++;
}
async function pinOrder(ks) { // some of the pins, in a new order. the rest keep their places
  const was = M.pins, on = new Set(ks); let i = 0; pinning++;
  M.pins = was.map(k => on.has(k) ? ks[i++] : k); emit('msg');
  try { await CH.poke('groups-ui', 'ui-action', { pins: { 'set-order': ks } }); } catch { M.pins = was; emit('msg'); toast('Not moved', 'bad'); }
  pinning++;
}
/* drag rows up and down inside a .mpins. like tiles in the launcher (sortable in app.js): a mouse
   just drags, a finger holds first, Esc puts it back */
function sortRows(root, done) {
  let P = null;
  const lay = () => {
    const dy = P.cy - P.y + root.scrollTop - P.s, c = P.mid[P.from] + dy;
    P.el.style.transform = `translateY(${dy}px)`;
    P.to = P.from + P.mid.filter((m, i) => i > P.from && c > m).length - P.mid.filter((m, i) => i < P.from && c < m).length;
    P.rows.forEach((r, i) => { if (r !== P.el) r.style.transform = i > P.from && i <= P.to ? `translateY(${-P.h}px)` : i < P.from && i >= P.to ? `translateY(${P.h}px)` : ''; });
  };
  const start = () => {
    closePop(); clearTimeout(HOLD.t); HOLD.on = true; // nothing redraws until the drop
    P.on = true; P.rows = [...P.el.parentElement.children]; P.from = P.to = P.rows.indexOf(P.el); P.h = P.el.offsetHeight; P.s = root.scrollTop;
    P.mid = P.rows.map(r => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; });
    P.el.parentElement.classList.add('sorting'); P.el.classList.add('lift'); dropBack = () => end(false);
  };
  const end = keep => {
    const p = P; P = null;
    removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel);
    if (!p.on) return;
    dropBack = null; p.el.parentElement && p.el.parentElement.classList.remove('sorting'); p.el.classList.remove('lift'); p.rows.forEach(r => { r.style.transform = ''; });
    LP.eat = true; setTimeout(() => { LP.eat = false; }, 60); // the click that ends a drag opens nothing
    letGo();
    if (keep && p.to !== p.from) { const ks = p.rows.map(r => r.title); ks.splice(p.to, 0, ks.splice(p.from, 1)[0]); done(ks); }
  };
  const move = e => {
    if (e.pointerId !== P.id) return;
    if (!P.el.isConnected || (!P.touch && !e.buttons)) return end(false);
    P.cy = e.clientY;
    if (!P.on) {
      const far = Math.hypot(e.clientX - P.x, e.clientY - P.y);
      if (P.touch && !LP.eat) { if (far > 10) end(false); return; } // a scroll
      if (far < (P.touch ? 10 : 5)) return;
      start();
    }
    lay();
  };
  const up = e => { if (e.pointerId === P.id) end(true); }, cancel = e => { if (e.pointerId === P.id) end(false); };
  root.addEventListener('pointerdown', e => {
    if (P || !e.isPrimary || e.button) return;
    const el = e.target.closest('.mpins > .mrow'); if (!el || el.parentElement.children.length < 2) return;
    P = { el, id: e.pointerId, touch: e.pointerType === 'touch', x: e.clientX, y: e.clientY, cy: e.clientY };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel);
  });
  root.addEventListener('touchmove', e => { if (P && (P.on || LP.eat) && e.cancelable) e.preventDefault(); }, { passive: false });
}
const hasIcon = k => (S.L.prefs.convos || []).some(c => c.k === k), iconKind = k => 'c:' + k;
function pinIcon(k, yes) {
  const L = S.L, key = 'sys:' + iconKind(k), rest = (L.prefs.convos || []).filter(c => c.k !== k), hp = homePref();
  L.prefs.convos = yes ? [...rest, { k, title: convoTitle(k) }] : rest;
  if (!yes) { // and from wherever its icon was put
    L.pinned = L.pinned.filter(x => x !== key); L.recent = L.recent.filter(x => x !== key); L.prefs.autostart = L.prefs.autostart.filter(x => x !== key);
    hp.system = hp.system.filter(x => x !== key); for (const d of Object.values(hp.dirs)) d.keys = d.keys.filter(x => x !== key);
  }
  syncIcons(); renderTasks(); redrawApps(); saveLayout();
  if (yes) toast('Added next to Vantage Chat', 'ok');
}
/* its picture: theirs, or the group's, or a letter */
function convoFace(k) {
  if (kindOf(k) === 'dm') return { img: picOf(k) || sigilUrl(k), bg: picOf(k) ? null : shipColor(k) };
  const g = M.groups[groupOf(k)];
  return { img: goodPic(g && g.meta && g.meta.image) };
}
/* make SYS match prefs.convos, with the names and pictures we know now */
let iconSig = '';
function syncIcons() {
  if (!S.L) return;
  const want = S.L.prefs.convos || [], kinds = new Set(want.map(c => iconKind(c.k)));
  for (const s in SYS) if (SYS[s].convo && !kinds.has(s)) { [...WM.wins.values()].filter(w => w.kind === s).forEach(closeWin); delete SYS[s]; delete VIEWS[s]; }
  for (const c of want) {
    const s = iconKind(c.k), f = convoFace(c.k);
    if (M.ready && isConvo(c.k)) c.title = convoTitle(c.k);
    SYS[s] = { title: c.title, icon: 'msg', w: 560, h: 640, convo: c.k, f,
      face: cls => h('span', { class: 'ai ' + (f.img ? '' : 'sys ') + cls, style: { backgroundImage: f.img ? `url("${f.img.replace(/["\\\n]/g, encodeURIComponent)}")` : null, backgroundColor: f.img ? f.bg : null } }, f.img ? null : (c.title.replace(/^~/, '')[0] || '#').toUpperCase()) };
    VIEWS[s] = (root, w) => VIEWS.messages(root, w, c.k);
    for (const w of WM.wins.values()) if (w.kind === s && w.titleEl.textContent !== c.title) w.titleEl.textContent = c.title;
  }
  const sig = JSON.stringify(want.map(c => [c, SYS[iconKind(c.k)].f])), changed = iconSig && sig !== iconSig; iconSig = sig;
  return changed;
}
on('msg', () => { if (syncIcons()) { renderTasks(); redrawApps(); } });
/* how far this browser has announced messages (ms), kept between visits */
let toldMs = 0;
function toldAt(ms) {
  if (ms === undefined) { if (!toldMs) try { toldMs = +localStorage.getItem('vantage-told') || 0; } catch { } }
  else if (ms !== toldMs) { toldMs = ms; try { localStorage.setItem('vantage-told', ms); } catch { } }
  return toldMs;
}
/* a banner for new messages: not for the conversation you're reading, and not under do
   not disturb. Tlon's agents don't post to %hark, so this is the only thing announcing them */
async function bannerNew(keys) {
  const p = S.L.prefs;
  if (p.dnd || p.muted.includes('sys:messages')) return;
  const reading = k => inWin[k] > 0 && document.hasFocus() && !document.hidden;
  keys = keys.filter(k => !reading(k));
  if (!keys.length) return;
  try {
    const heads = await scry('groups-ui', '/v4/heads');
    for (const x of heads.channels || []) M.heads[x.nest] = x;
    for (const x of heads.dms || []) M.heads[typeof x.whom === 'string' ? x.whom : x.whom.ship || x.whom.club] = x;
  } catch { }
  for (const k of keys.slice(0, 3)) {
    const hd = M.heads[k], post = hd && hd.latest && norm(hd.latest, '');
    if (post && post.author === our()) continue;
    const who = post ? nick(post.author) : '';
    const title = kindOf(k) === 'dm' ? who || convoTitle(k) : convoTitle(k);
    const go = () => invited(k) ? openSys('messages') : openConvo(k); // an invite is answered from the list
    const body = post ? (kindOf(k) === 'dm' ? '' : who + ': ') + plain(post.content).slice(0, 140) : invited(k) ? 'wants to message you' : 'New messages';
    richToast('sys:messages', [h('b', null, title), ' ', body], go, null, 7000);
    sysNote(title, body, 'msg:' + k, null, go);
  }
}
const msgUnreadTotal = () => Object.entries(M.loud).reduce((a, [k, n]) => a + (isConvo(k) ? n : 0), 0);
const inClub = k => ((M.clubs[k] || {}).team || []).includes(our()), clubAsks = () => Object.keys(M.clubs).filter(k => !inClub(k) && ((M.clubs[k] || {}).hive || []).includes(our()));
const invited = k => M.dmInvites.includes(k) || (kindOf(k) === 'club' && !!M.clubs[k] && !inClub(k));
const clubPoke = (id, delta) => CH.poke('chat', 'chat-club-action-2', { id, diff: { uid: '0v4', delta } });
const answer = (k, yes) => kindOf(k) === 'club' ? clubPoke(k, { team: { ship: our(), ok: yes } }) : CH.poke('chat', 'chat-dm-rsvp', { ship: k, ok: yes });
const isConvo = k => isChan(k) ? !!groupOf(k) : kindOf(k) === 'dm' ? M.dms.includes(k) || M.dmInvites.includes(k) : !!M.clubs[k];

/* a post from either agent, in one shape */
function norm(raw, key) {
  if (!raw || !raw.essay && !raw['reply-essay'] && !raw.memo) return null;
  const e = raw.essay || raw['reply-essay'] || raw.memo, sl = raw.seal || {};
  const author = typeof e.author === 'string' ? e.author : e.author && e.author.ship;
  const p = {
    key, sort: unDot(sl.time || key), id: sl.id && sl.id.includes('/') ? sl.id : key,
    author, sent: e.sent, content: e.content || [], kind: e.kind, meta: e.meta || null, blob: e.blob,
    reacts: sl.reacts || {}, replyCount: (sl.meta && sl.meta.replyCount) || 0, lastRepliers: (sl.meta && sl.meta.lastRepliers) || [],
    replies: [], edited: +String(raw.revision || 0).replace(/\./g, '') > 0,
  };
  if (raw.seal && raw.seal.replies && typeof raw.seal.replies === 'object')
    p.replies = Object.entries(raw.seal.replies).map(([k, r]) => norm(r, k)).filter(Boolean).sort((a, b) => a.sort < b.sort ? -1 : 1);
  return p;
}
function postsPath(k, which, cursor, n = 50) {
  const kd = kindOf(k), seg = which === 'older' ? `older/${cursor}/${n}` : `newest/${n}`;
  if (isChan(k)) return ['channels', `/v5/${k}/posts/${seg}/post`];
  if (kd === 'dm') return ['chat', `/v4/dm/${k}/writs/${seg}/heavy`];
  return ['chat', `/v4/club/${k}/writs/${seg}/heavy`];
}
async function loadConvo(k, older, quiet) { // quiet: only redraw if something's different
  const c = M.convos[k] = M.convos[k] || { posts: new Map(), older: null, loaded: false };
  if (older && !c.older) return false;
  const [app, path] = postsPath(k, older ? 'older' : 'newest', c.older);
  const my = older ? 0 : c.asked = (c.asked || 0) + 1;
  let r; try { r = await scry(app, path); if (c.out) quiet = false; c.out = false; } catch (e) { c.out = isChan(k) && !c.posts.size && /scry 404/.test(e.message); c.loaded = true; emit('msg:' + k); return false; }
  const items = r.posts || r.writs || {};
  // go on from the oldest one here: the ship's own marker is the one after it, undotted, and asking from there skips it
  const next = r.older ? Object.keys(items).reduce((a, b) => a == null || unDot(b) < unDot(a) ? b : a, null) : null;
  if (!older) {
    if (my < (c.got || 0)) return true; // a later answer got here first
    c.got = my; const was = c.sig; c.sig = JSON.stringify(items); if (quiet && c.loaded && was === c.sig) return true;
    // away for longer than a page: don't join old and new over a hole
    const lo = Object.keys(items).map(unDot).reduce((a, b) => a == null || b < a ? b : a, null);
    if (c.loaded && c.posts.size && lo != null && [...c.posts.values()].every(p => p.sort < lo)) { c.posts.clear(); c.older = null; }
  }
  for (const [id, raw] of Object.entries(items)) {
    const p = norm(raw, id);
    if (p) c.posts.set(id, p); else c.posts.delete(id); // tombstones and deletions
  }
  if (!older) {
    // a fresh newest page: drop anything newer-than-oldest that's gone (deleted)
    const ks = Object.keys(items).map(unDot); const lo = ks.length ? ks.reduce((a, b) => a < b ? a : b) : null;
    if (lo != null) for (const [id, p] of c.posts) if (p.sort >= lo && !(id in items)) c.posts.delete(id);
  }
  if (older) c.older = next; else if (!c.loaded || c.posts.size <= Object.keys(items).length) c.older = next;
  c.loaded = true; landed(k);
  meet([...new Set([...c.posts.values()].flatMap(p => [p.author, ...p.lastRepliers]))]);
  emit('msg:' + k);
  return true;
}
const sorted = c => [...c.posts.values()].sort((a, b) => a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0);

/* ---------- pokes ---------- */
const chanPoke = (nest, action) => CH.poke('channels', 'channel-action-2', { channel: { nest, action } });
function chatPoke(k, id, delta) {
  if (kindOf(k) === 'dm') return CH.poke('chat', 'chat-dm-action-2', { ship: k, diff: { id, delta } });
  return CH.poke('chat', 'chat-club-action-2', { id: k, diff: { uid: '0v4', delta: { writ: { id, delta } } } });
}
let lastSent = 0;
const sentNow = () => lastSent = Math.max(Date.now(), lastSent + 1); // two in the same instant would be one message
async function sendPost(k, content, meta, sent = sentNow()) {
  const me = our();
  if (isChan(k)) {
    const kind = '/' + kindOf(k);
    await chanPoke(k, { post: { add: { content, sent, kind, author: me, blob: null, meta: meta || null } } });
  } else {
    await chatPoke(k, `${me}/${daOf(sent)}`, { add: { essay: { content, sent, kind: '/chat', author: me, meta: null, blob: null }, time: null } });
  }
  refreshSoon(k);
}
async function sendReply(k, parent, content, sent = sentNow()) {
  const me = our();
  if (isChan(k)) await chanPoke(k, { post: { reply: { id: parent.id, action: { add: { content, author: me, sent, blob: null } } } } });
  else await chatPoke(k, parent.id, { reply: { id: `${me}/${daOf(sent)}`, meta: null, delta: { add: { 'reply-essay': { content, author: me, sent, blob: null }, time: null } } } });
  refreshSoon(k);
}
/* say it: on screen at once, faint until the ship has it. one at a time, so they land in order */
const outQ = {};
function say(k, content, parent) {
  const sent = sentNow(), o = { key: 'out' + sent, out: true, author: our(), sent, content, parent: parent ? parent.key : null, to: parent && { id: parent.id }, reacts: {}, replies: [], replyCount: 0, lastRepliers: [] };
  (M.out[k] = M.out[k] || []).push(o); sendOut(k, o);
}
function sendOut(k, o) {
  o.err = false; emit('msg:' + k);
  outQ[k] = (outQ[k] || Promise.resolve()).then(() => o.to ? sendReply(k, o.to, o.content, o.sent) : sendPost(k, o.content, null, o.sent)).catch(() => { o.err = true; emit('msg:' + k); });
}
function dropOut(k, o) { M.out[k] = (M.out[k] || []).filter(x => x !== o); emit('msg:' + k); }
const outFor = (k, pk = null) => (M.out[k] || []).filter(o => o.parent === pk);
function landed(k) { // the ship has them: they're in the conversation now
  const c = M.convos[k], os = M.out[k]; if (!c || !os || !os.length) return;
  const got = new Set(); for (const p of c.posts.values()) for (const x of [p, ...p.replies]) if (x.author === our()) got.add(x.sent);
  M.out[k] = os.filter(o => !got.has(o.sent));
}
async function react(k, p, emoji, parent) {
  const me = our(), mine = p.reacts[me] === emoji;
  if (isChan(k)) {
    const a = mine ? { 'del-react': { id: p.id, ship: me } } : { 'add-react': { id: p.id, react: emoji, ship: me } };
    await chanPoke(k, { post: parent ? { reply: { id: parent.id, action: a } } : a });
  } else {
    const d = mine ? { 'del-react': me } : { 'add-react': { react: emoji, author: me } };
    await chatPoke(k, parent ? parent.id : p.id, parent ? { reply: { id: p.id, meta: null, delta: d } } : d);
  }
  if (mine) delete p.reacts[me]; else p.reacts[me] = emoji;
  emit('msg:' + k); refreshSoon(k);
}
async function editPost(k, p, parent, content, meta = p.meta) { // channels only: %chat has no edit
  const base = { content, author: our(), sent: p.sent, blob: p.blob || null };
  if (parent) await chanPoke(k, { post: { reply: { id: parent.id, action: { edit: { id: p.id, 'reply-essay': base } } } } });
  else await chanPoke(k, { post: { edit: { id: p.id, essay: { ...base, kind: p.kind || '/' + kindOf(k), meta: meta || null } } } });
  Object.assign(p, { content, meta, edited: true });
  emit('msg:' + k); refreshSoon(k);
}
async function delPost(k, p, parent) {
  if (isChan(k)) await chanPoke(k, { post: parent ? { reply: { id: parent.id, action: { del: p.id } } } : { del: p.id } });
  else await chatPoke(k, parent ? parent.id : p.id, parent ? { reply: { id: p.id, meta: null, delta: { del: null } } } : { del: null });
  const c = M.convos[k];
  if (c && !parent) c.posts.delete(p.key);
  if (parent) parent.replies = parent.replies.filter(r => r !== p);
  emit('msg:' + k); refreshSoon(k);
}
function sourceOf(k) {
  const kd = kindOf(k);
  if (kd === 'dm') return { dm: { ship: k } };
  if (kd === 'club') return { dm: { club: k } };
  return { channel: { nest: k, group: groupOf(k) } };
}
async function pokeRead(source, deep = false) {
  const read = { read: { source, action: { all: { time: null, deep } } } };
  try { await CH.poke('activity', 'activity-action-2', read); }
  catch { try { await CH.poke('activity', 'activity-action-1', read); } catch { } }
}
function setUnread(k, n) {
  M.unread[k] = n; if (M.loud[k]) M.loud[k] = Math.min(M.loud[k], n); if (!M.loud[k]) delete M.loud[k];
  emit('msg'); renderTasks();
}
/* unread replies stay counted until their thread is opened */
const threadsLeft = k => Object.values((M.threads || {})[k] || {}).reduce((a, t) => a + t.n, 0);
const threadId = (k, p) => isChan(k) ? p.key : p.id; // how %activity names a post's thread
const lastRead = {};
function markConvoRead(k) { // false: too soon after the last time, ask again
  const left = threadsLeft(k);
  if (!M.unread[k] || M.unread[k] <= left) return true;
  if (Date.now() - (lastRead[k] || 0) < 3000) return false;
  lastRead[k] = Date.now();
  setUnread(k, left); pokeRead(sourceOf(k), !M.threads); // can't tell which threads: take them all as read, or they'd never clear
  return true;
}
function markThreadRead(k, p) {
  const ts = M.threads && M.threads[k], id = threadId(k, p), t = ts && ts[id]; if (!t) return;
  delete ts[id]; setUnread(k, Math.max(0, (M.unread[k] || 0) - t.n)); pokeRead(t.source);
}
function markAllRead(k) { if (!M.unread[k]) return; if (M.threads) delete M.threads[k]; setUnread(k, 0); pokeRead(sourceOf(k), true); }

/* ---------- live ---------- */
const pending = new Set();
const flush = debounce(() => {
  const ks = [...pending]; pending.clear();
  for (const k of ks) if (M.open.has(k)) loadConvo(k);
}, 250);
function refreshSoon(k) { pending.add(k); flush(); headsSoon(); }
const headsSoon = debounce(async () => {
  try {
    const heads = await scry('groups-ui', '/v4/heads');
    for (const x of heads.channels || []) M.heads[x.nest] = x;
    for (const x of heads.dms || []) M.heads[typeof x.whom === 'string' ? x.whom : x.whom.ship || x.whom.club] = x;
  } catch { }
  emit('msg');
}, 600);
const activitySoon = debounce(msgActivity, 400);
const listsSoon = debounce(() => msgLoad(), 1500);
/* facts are matched loosely: any nest or whom we can see, else every open convo */
function onMsgFact(j) {
  const s = JSON.stringify(j).slice(0, 4000);
  const hit = [...M.open].filter(k => s.includes(k));
  (hit.length ? hit : [...M.open]).forEach(k => pending.add(k));
  flush(); headsSoon();
  if (/"(club|dm)-?(invite|rsvp)|"invited"|"create"|"team"|"hive"/.test(s)) listsSoon();
}
CH.watch('channels', '/v4', onMsgFact);
CH.watch('chat', '/v4', onMsgFact);
CH.watch('chat', '/v1/clubs', listsSoon); // who's in a group DM, and its name: Tlon 12.2 leaves these out of /v4
CH.watch('activity', '/v4', activitySoon); // new events come only here; /v4/unreads carries just reads
CH.watch('groups', '/v3/groups', listsSoon);
CH.watch('contacts', '/v1/news', onPeople);

/* ---------- story: render ---------- */
const IMG = /\.(png|jpe?g|gif|webp|avif|svg)(\?.*)?$/i;
const URLRX = /https?:\/\/[^\s<>"]+[^\s<>".,;:!?)\]]/g;
function inlines(xs, out = []) {
  for (const x of xs || []) {
    if (typeof x === 'string') out.push(...linkify(x));
    else if (x.bold) out.push(h('b', null, inlines(x.bold)));
    else if (x.italics) out.push(h('i', null, inlines(x.italics)));
    else if (x.strike) out.push(h('s', null, inlines(x.strike)));
    else if (x['inline-code'] != null) out.push(h('code', null, x['inline-code']));
    else if (x.code != null) out.push(h('pre', { class: 'mcode' }, x.code));
    else if (x.blockquote) out.push(h('blockquote', null, inlines(x.blockquote)));
    else if (x.ship) out.push(h('span', { class: 'mention' + (x.ship === our() ? ' me' : ''), title: x.ship, onclick: e => { e.stopPropagation(); profile(x.ship, e.currentTarget); } }, nick(x.ship)));
    else if (x.sect !== undefined) out.push(h('span', { class: 'mention' }, '@' + (x.sect || 'all')));
    else if (x.tag) out.push(h('span', { class: 'tag' }, '#' + x.tag));
    else if (x.link) out.push(h('a', { href: x.link.href, target: '_blank', rel: 'noopener noreferrer' }, x.link.content || x.link.href));
    else if ('break' in x) out.push(h('br'));
    else if (x.task) out.push(h('span', null, x.task.checked ? '☑ ' : '☐ ', inlines(x.task.content)));
    else if (x.block) out.push(h('span', { class: 'faint' }, x.block.text || ''));
  }
  return out;
}
function linkify(s) {
  const out = []; let i = 0;
  for (const m of s.matchAll(URLRX)) {
    if (m.index > i) out.push(s.slice(i, m.index));
    out.push(h('a', { href: m[0], target: '_blank', rel: 'noopener noreferrer' }, m[0]));
    i = m.index + m[0].length;
  }
  if (i < s.length) out.push(s.slice(i));
  return out;
}
function story(content, opts = {}) {
  const el = h('div', { class: 'story' });
  const imgs = [];
  for (const v of content || []) {
    if (v.inline) {
      const p = h('p', null, inlines(v.inline));
      if (p.childNodes.length) el.append(p);
      JSON.stringify(v.inline).replace(URLRX, u => { if (IMG.test(u)) imgs.push(u); return u; });
    } else if (v.block) {
      const b = v.block;
      if (b.image) el.append(mimg(b.image.src, b.image.alt));
      else if (b.link) el.append(linkCard(b.link));
      else if (b.header) el.append(h(b.header.tag || 'h3', null, inlines(b.header.content)));
      else if (b.code) el.append(h('pre', { class: 'mcode' }, b.code.code));
      else if (b.rule !== undefined) el.append(h('hr'));
      else if (b.listing) el.append(listing(b.listing));
      else if (b.cite) el.append(opts.flat ? h('div', { class: 'faint' }, '↪') : cite(b.cite));
    }
  }
  if (!opts.noPreview) for (const u of imgs.slice(0, 4)) el.append(mimg(u));
  return el;
}
/* a post quoted from somewhere else. ids sit in its path: /msg/170.141…, /note/170…/170… (a reply) */
function citeAt(c) { const ids = ((c.chan && c.chan.where) || '').split('/').filter(x => /^[\d.]+$/.test(x)); return ids.length ? { nest: c.chan.nest, id: ids[0], reply: ids[1] } : null; }
function loadCite(at) {
  const key = [at.nest, at.id, at.reply].join('/'), was = M.cites[key];
  if (was) return was;
  const c = M.cites[key] = { state: 'wait' };
  const done = raw => {
    if (c.state !== 'wait') return;
    const r = (raw && raw.reference) || {}, p = r.reply ? norm(r.reply.reply, at.reply) : norm(r.post, at.id);
    c.state = p ? 'ok' : 'gone'; c.p = p; if (p) meet([p.author]);
    emit('cite:' + key);
  };
  (async () => {
    const local = M.convos[at.nest] && M.convos[at.nest].posts.get(at.id), mine = local && (at.reply ? local.replies.find(r => r.key === at.reply) : local);
    if (mine) { c.state = 'ok'; c.p = mine; return; }
    const tail = `${at.nest}/post/${at.id}${at.reply ? '/' + at.reply : ''}`;
    const ask = path => new Promise(ok => {
      let off = () => { }; const end = raw => { clearTimeout(t); off(); ok(raw && raw.reference ? raw : null); }, t = setTimeout(() => end(null), 9e3);
      off = CH.watch('channels', path, end, () => end(null));
    });
    done(await ask(`/v5/said/${at.nest.split('/')[1]}/${tail}`) || await ask(`/v2/said/${tail}`)); // the second is for hosts on an older Tlon
  })();
  return c;
}
function cite(c) {
  const at = citeAt(c), grp = c.group || (c.chan && groupOf(c.chan.nest));
  if (!at) {
    const g = c.group && M.groups[c.group], app = c.desk && c.desk.flag;
    return h('div', { class: 'cite' }, h('span', { class: 'kic' }, c.group ? '◆' : '↪'), h('span', { class: 'grow ell' }, c.group ? (g && g.meta && g.meta.title) || c.group : app || (c.chan ? c.chan.nest : 'reference')),
      c.group && !g ? h('button', { class: 'btn', onclick: () => joinGroup(c.group) }, 'Join') : app ? h('button', { class: 'btn', onclick: () => openSys('center', { tab: 'get', ship: app.split('/')[0] }) }, 'See') : null);
  }
  const el = h('div', { class: 'cite post' }), r = loadCite(at), where = () => (grp ? convoTitle(at.nest) : at.nest.split('/').pop());
  const draw = () => {
    if (r.state !== 'ok') return clear(el, h('span', { class: 'faint' }, r.state === 'wait' ? 'Loading a post from ' + where() : 'A post in ' + where() + ' you can’t see from here'));
    const p = r.p, m = p.meta || {};
    clear(el, h('div', { class: 'ch' }, avatar(p.author, 'xs'), h('b', { class: 'ell' }, nick(p.author)), h('span', { class: 'faint ell' }, where() + ' · ' + new Date(p.sent).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))),
      h('div', { class: 'cb' }, m.title ? h('b', null, m.title) : null, story(p.content, { flat: true })));
  };
  draw();
  if (r.state === 'wait') { const off = on('cite:' + [at.nest, at.id, at.reply].join('/'), () => { off(); draw(); emit('grew'); }); }
  if (isConvo(at.nest)) { el.classList.add('go'); el.onclick = e => { if (!e.target.closest('a')) { M.jump = { k: at.nest, id: at.id }; openConvo(at.nest); emit('jump'); } }; }
  return el;
}
function listing(l) {
  if (l.item) return h('li', null, inlines(l.item));
  const L = h(l.list.type === 'ordered' ? 'ol' : 'ul');
  for (const x of l.list.items || []) L.append(listing(x));
  return L;
}
function mimg(src, alt) {
  if (!/^https?:\/\//.test(src || '')) return h('span');
  return h('a', { href: src, target: '_blank', rel: 'noopener noreferrer', class: 'mimg', onclick: e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); lookAt(src, alt); } }, h('img', { src, alt: alt || '', loading: 'lazy', referrerpolicy: 'no-referrer' }));
}
/* a picture, over everything. arrows go through the others beside it */
function lookAt(src, alt) {
  const all = [...new Set($$('.mimg').map(a => a.href))]; let at = Math.max(0, all.indexOf(new URL(src, location.href).href));
  const img = h('img', { src, alt: alt || '', referrerpolicy: 'no-referrer' }), out = h('a', { class: 'wb', href: src, target: '_blank', rel: 'noopener noreferrer', title: 'Open in a new tab' }, icon('pop')), was = document.activeElement;
  const shut = () => { el.remove(); if (was && was.isConnected) was.focus(); }, go = d => { if (all.length < 2) return; at = (at + d + all.length) % all.length; img.src = out.href = all[at]; };
  const el = h('div', { class: 'mlook', tabindex: '-1', role: 'dialog', 'aria-label': 'Picture', onclick: e => { if (!e.target.closest('a, button')) shut(); },
    onkeydown: e => { e.stopPropagation(); if (e.key === 'Escape') shut(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); } }, img, h('div', { class: 'mlb' }, out, h('button', { class: 'wb', title: 'Close', onclick: shut }, icon('x'))));
  document.body.append(el); el.focus();
}
function linkCard(l) {
  const m = l.meta || {};
  return h('a', { class: 'lcard', href: l.url, target: '_blank', rel: 'noopener noreferrer' },
    m.previewImageUrl ? h('img', { src: m.previewImageUrl, loading: 'lazy', referrerpolicy: 'no-referrer' }) : null,
    h('div', null, h('b', null, m.title || l.url), m.description ? h('div', { class: 'dim' }, m.description.slice(0, 180)) : null, h('div', { class: 'faint mono' }, m.siteName || new URL(l.url).host)));
}
function plain(content) {
  const t = []; const walk = xs => { for (const x of xs || []) { if (typeof x === 'string') t.push(x); else if (x.ship) t.push(nick(x.ship)); else if (x.link) t.push(x.link.content || x.link.href); else if (x['inline-code']) t.push(x['inline-code']); else for (const k of ['bold', 'italics', 'strike', 'blockquote']) if (x[k]) walk(x[k]); } };
  for (const v of content || []) { if (v.inline) walk(v.inline); else if (v.block) t.push(v.block.image ? '[image]' : v.block.link ? '[link]' : ''); }
  return t.join(' ').replace(/\s+/g, ' ').trim();
}

/* ---------- story: compose ---------- */
const SHIPRX = '~(?:[a-z]{6}(?:--?[a-z]{6})*|[a-z]{3})(?![a-z-])';
const INRX = new RegExp('(`[^`]+`)|\\[([^\\]\\n]+)\\]\\((https?:\\/\\/[^\\s)]+)\\)|(https?:\\/\\/[^\\s]+)|(' + SHIPRX + ')|\\*\\*(\\S(?:.*?\\S)?)\\*\\*|~~(\\S(?:.*?\\S)?)~~|(?<![\\w*])\\*([^\\s*](?:[^*]*[^\\s*])?)\\*(?![\\w*])|(?<!\\w)_([^\\s_](?:[^_]*[^\\s_])?)_(?!\\w)', 'g');
function toInlines(ln) {
  const out = []; let at = 0;
  for (const m of ln.matchAll(INRX)) {
    if (m.index > at) out.push(ln.slice(at, m.index));
    out.push(m[1] ? { 'inline-code': m[1].slice(1, -1) } : m[3] ? { link: { href: m[3], content: m[2] } } : m[4] ? { link: { href: m[4], content: m[4] } } : m[5] ? { ship: m[5] }
      : m[6] ? { bold: toInlines(m[6]) } : m[7] ? { strike: toInlines(m[7]) } : { italics: toInlines(m[8] || m[9]) });
    at = m.index + m[0].length;
  }
  if (at < ln.length) out.push(ln.slice(at));
  return out;
}
/* markdown-ish text -> a story: **bold** *italic* ~~strike~~ `code` ```blocks``` > quotes [links](…) */
function toStory(text, paras) {
  text = text.replace(/\s+$/, '');
  if (/^https?:\/\/\S+$/.test(text) && IMG.test(text)) return [{ block: { image: { src: text, height: 0, width: 0, alt: '' } } }];
  const out = [];
  text.split(/^```(\w*)\n([\s\S]*?)\n?```$/m).forEach((part, i, all) => {
    if (i % 3 === 1) return void out.push({ block: { code: { code: all[i + 1], lang: part || 'plaintext' } } });
    if (i % 3 === 2 || !(part = part.replace(/^\n+|\n+$/g, ''))) return;
    for (const para of paras ? part.split(/\n{2,}/) : [part]) {
      const inl = [], ls = para.split('\n');
      for (let j = 0; j < ls.length; j++) {
        if (j) inl.push({ break: null });
        if (!/^> ?/.test(ls[j])) { inl.push(...toInlines(ls[j])); continue; }
        const q = []; for (; j < ls.length && /^> ?/.test(ls[j]); j++) { if (q.length) q.push({ break: null }); q.push(...toInlines(ls[j].replace(/^> ?/, ''))); }
        j--; inl.push({ blockquote: q });
      }
      out.push({ inline: inl });
    }
  });
  return out;
}
/* and back, for editing. null when something in it has no way to be typed: those posts can't be edited here */
function toText(content) {
  const inl = xs => (xs || []).map(x => {
    if (typeof x === 'string') return x;
    if (x.ship) return x.ship; if ('break' in x) return '\n';
    if (x['inline-code'] != null) return '`' + x['inline-code'] + '`';
    if (x.link) return !x.link.content || x.link.content === x.link.href ? x.link.href : `[${x.link.content}](${x.link.href})`;
    if (x.bold) return `**${inl(x.bold)}**`; if (x.italics) return `*${inl(x.italics)}*`; if (x.strike) return `~~${inl(x.strike)}~~`;
    if (x.blockquote) return inl(x.blockquote).replace(/\n$/, '').split('\n').map(l => '> ' + l).join('\n');
    throw 0;
  }).join('');
  const isText = v => v.inline || (v.block && v.block.code), vs = content || [], a = vs.findIndex(isText), b = vs.findLastIndex(isText);
  if (a < 0) return { text: '', pre: [], post: vs };
  const mid = vs.slice(a, b + 1);
  if (!mid.every(isText)) return null;
  try {
    const text = mid.map(v => v.inline ? inl(v.inline).replace(/\s+$/, '') : '```' + (v.block.code.lang === 'plaintext' ? '' : v.block.code.lang || '') + '\n' + v.block.code.code + '\n```').join('\n\n');
    // only if typing it back gives the same thing
    const flat = c => JSON.stringify(c.map(v => v.inline ? { inline: v.inline.concat({ break: null }, { break: null }) } : v)).replace(/"\},\{"inline":\[/g, '","').replace(/\]\},\{"inline":\[/g, ',').replace(/","/g, '').replace(/(,?\{"break":null\})+\]/g, ']').replace(/"lang":"[^"]*"/g, '');
    return flat(toStory(text)) === flat(mid) || flat(toStory(text, true)) === flat(mid) ? { text, pre: vs.slice(0, a), post: vs.slice(b + 1) } : null;
  } catch { return null; }
}

/* ---------- pictures for the composer: they go to the ship's bucket, like Storage's ---------- */
let bucket = null;
async function getBucket() {
  if (bucket && Date.now() - bucket.at < 60e3) return bucket.c;
  let c; try { c = await loadS3(); } catch { throw new Error('No storage on this ship'); }
  if (!s3Ready(c)) throw new Error(c.service === 'presigned-url' ? 'Tlon hosts this ship’s uploads; Vantage can only use a bucket of your own' : 'Set up a bucket in Storage to send pictures');
  bucket = { c, at: Date.now() }; return c;
}
async function putPicture(file, onp) {
  const c = await getBucket(), ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace(/\+.*/, '');
  const name = (file.name || 'image.' + ext).replace(/[^\w.\-]+/g, '-').slice(-60), key = `${our().slice(1)}/${Date.now()}-${name}`;
  let width = 0, height = 0; try { const b = await createImageBitmap(file); width = b.width; height = b.height; b.close(); } catch { }
  try { await s3Put(c, key, file, true, onp); } catch (e) { throw new Error(e.cors ? 'The bucket refuses uploads from this page: see Storage' : 'Upload failed: ' + e.message); }
  const src = s3Public(c, key), seen = await tryImage(src).then(() => true, () => false);
  return { block: { image: { src, width, height, alt: file.name || '' } }, hidden: !seen };
}
const pictures = fs => [...fs].filter(f => f.type.startsWith('image/'));
const pickPictures = go => h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: e => go([...e.target.files]) }).click();
function dropPictures(el, go) {
  const files = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  el.addEventListener('dragover', e => { if (files(e)) { e.preventDefault(); el.classList.add('drop'); } });
  el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) el.classList.remove('drop'); });
  el.addEventListener('drop', e => { if (!files(e)) return; e.preventDefault(); el.classList.remove('drop'); const ps = pictures(e.dataTransfer.files); ps.length ? go(ps) : toast('Only pictures can be sent', 'bad'); });
}
const blockName = v => { const b = v.block || {}; return b.image ? '' : b.link ? 'link' : b.cite ? 'quote' : b.listing ? 'list' : b.header ? 'heading' : 'block'; };

/* who can read a conversation, by the group's own rules: everyone in the group, or if the
   channel names roles, whoever has one of them, and always those who run the group */
function readersOf(k) { // null: can't say
  if (kindOf(k) === 'dm') return { open: false, ships: [...new Set([our(), k])] };
  if (!isChan(k)) { const c = M.clubs[k]; return c ? { open: false, ships: [...new Set(c.team || [])], asked: (c.hive || []).filter(s => !(c.team || []).includes(s)) } : null; }
  const f = groupOf(k), g = M.groups[f]; if (!g) return null;
  const rs = g.channels[k].readers || [];
  return { f, roles: rs, open: !rs.length && (g.admissions || {}).privacy === 'public',
    ships: Object.keys(g.seats || {}).filter(s => !rs.length || runsGroup(f, s) || ((g.seats[s] || {}).roles || []).some(r => rs.includes(r))) };
}

/* who can be mentioned here: the people in it first, then everyone we know by name */
function peopleIn(k) {
  const g = isChan(k) && M.groups[groupOf(k)], c = M.convos[k], club = M.clubs[k];
  const here = new Set([...(kindOf(k) === 'dm' ? [k] : []), ...((club && club.team) || []), ...(c ? sorted(c).reverse().map(p => p.author) : []), ...Object.keys((g && g.seats) || {})]);
  return { here, all: [...here, ...Object.keys(M.contacts).filter(s => !here.has(s) && M.contacts[s].nickname)] };
}
function findPeople(k, q) {
  q = q.toLowerCase(); const { here, all } = peopleIn(k), out = [];
  for (const s of all) {
    if (s === our()) continue;
    const n = ((M.contacts[s] || {}).nickname || '').toLowerCase(), i = n.split(/\s+/).some(w => w.startsWith(q)) || s.slice(1).startsWith(q) ? 0 : q.length > 1 && (n.includes(q) || s.includes(q)) ? 1 : -1;
    if (i >= 0) out.push([i * 2 + !here.has(s), s]);
  }
  return out.sort((a, b) => a[0] - b[0]).slice(0, 6).map(x => x[1]);
}

/* ---------- sharing from an app (docs/APPS.md) ---------- */
function shareSheet(w, m) {
  const path = isLocal(m.path) ? m.path : null; if (!path || !str(m.title, 200)) return;
  const title = str(m.title, 200), by = str(m.by, 200), art = /^https?:\/\//.test(m.art) ? m.art : '', url = location.origin + path, a = appInfo(w.desk);
  const say = h('input', { class: 'inp', placeholder: 'Add a message', maxlength: 1000 }), find = h('input', { class: 'inp', placeholder: 'Send to', spellcheck: 'false', autocapitalize: 'off' }), list = h('div', { class: 'shl' });
  const talks = () => [...new Set([...Object.keys(M.heads), ...M.dms, ...Object.keys(M.clubs), ...Object.keys(M.groups).flatMap(g => Object.keys(M.groups[g].channels || {}))])]
    .filter(k => ['dm', 'club', 'chat'].includes(kindOf(k)) && isConvo(k) && !invited(k)).sort((x, y) => ((M.heads[y] || {}).recency || 0) - ((M.heads[x] || {}).recency || 0));
  const where = k => isChan(k) ? ((M.groups[groupOf(k)] || {}).meta || {}).title || '' : kindOf(k) === 'dm' && nick(k) !== shortShip(k) ? shortShip(k) : '';
  let busy = false;
  const send = async k => {
    if (busy) return; busy = true; list.classList.add('busy');
    const text = say.value.trim(), meta = { title, siteName: (a && a.title) || w.desk }; if (by) meta.description = by; if (art) meta.previewImageUrl = art;
    try { await sendPost(k, [...(text ? toStory(text) : []), { block: { link: { url, meta } } }]); closePop(); richToast('sys:messages', ['Sent to ', h('b', null, convoTitle(k))], () => openConvo(k)); }
    catch { toast('Not sent', 'bad'); busy = false; list.classList.remove('busy'); }
  };
  const draw = () => {
    const q = find.value.trim().toLowerCase(), all = talks(), ks = all.filter(k => !q || (convoTitle(k) + ' ' + where(k) + ' ' + k).toLowerCase().includes(q)).slice(0, 40);
    if (/^~[a-z]{3}([a-z]{3})?(--?[a-z]{6})*$/.test(q) && !ks.includes(q)) ks.unshift(q);
    clear(list, ks.map(k => h('button', { class: 'mpk', onclick: () => send(k) }, kindOf(k) === 'dm' ? avatar(k, 'sm') : h('span', { class: 'kic' }, KICON[kindOf(k)]), h('span', { class: 'ell' }, convoTitle(k)), h('span', { class: 'faint mono ell' }, where(k)))),
      ks.length ? null : h('div', { class: 'empty' }, M.ready ? 'No matches' : 'Loading'));
  };
  find.addEventListener('input', draw);
  find.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closePop(); } });
  const el = h('div', { class: 'pop share' }, h('div', { class: 'shh' }, art ? h('img', { src: art, alt: '', referrerpolicy: 'no-referrer' }) : appIcon(w.desk), h('span', { class: 'grow' }, h('b', { class: 'ell' }, title), h('span', { class: 'dim ell' }, by)),
    h('button', { class: 'wb', title: 'Copy link', onclick: () => navigator.clipboard.writeText(url).then(() => toast('Copied', 'ok')) }, icon('copy'))),
    str(m.note, 200) ? h('div', { class: 'warn shn' }, str(m.note, 200)) : null, h('div', { class: 'shf' }, say, find), list);
  draw(); const r = w.body.getBoundingClientRect();
  openPop(el, r.left + (r.width - Math.min(340, innerWidth - 8)) / 2, r.top + Math.min(60, r.height / 8));
  if (!M.ready) msgLoad().then(() => { if (popEl === el) draw(); });
  if (!TOUCH.matches) find.focus();
}

/* ---------- the window ---------- */
function openConvo(k) {
  if (k === VCHAT.nest) return openSys('chat');
  if ([...WM.wins.values()].some(w => w.kind === iconKind(k))) return openSys(iconKind(k)); // it's open on its own
  const w = openSys('messages', { key: k });
  return w;
}
/* the conversations on screen. two windows can have the same one. a widget keeps its messages
   coming too, but may be under a window, so it doesn't stop banners (inWin does) */
const showing = {}, inWin = {};
function shows(k, yes, widget) {
  const n = yes ? 1 : -1; if (!widget) inWin[k] = (inWin[k] || 0) + n;
  showing[k] = (showing[k] || 0) + n; if (showing[k] > 0) M.open.add(k); else { delete showing[k]; M.open.delete(k); }
}
/* any channel, on the desktop */
WIDGETS.channel = {
  title: 'Tlon channel…', w: 330, size: [250, 200, 380],
  pick: () => pickChannel((nest, title) => addWidget('channel', { nest, title })),
  render(b, wd) {
    if (inMobile()) return peek(b, wd.nest);
    b.classList.add('wchan');
    const w = { widget: true, opts: {}, hot: false }, out = e => { w.hot = b.contains(e.target); };
    document.addEventListener('pointerdown', out, true);
    const stop = VIEWS.messages(b, w, wd.nest);
    return () => { document.removeEventListener('pointerdown', out, true); stop(); };
  },
  menu: wd => [{ label: 'Open in a window', icon: 'max', on: () => openConvo(wd.nest) }, { label: 'Another channel…', icon: 'msg', on: () => pickChannel((nest, title) => { Object.assign(wd, { nest, title }); renderWidgets(); saveLayout(); }) }],
};
/* on a phone's home page: the last few lines, and a tap opens it */
function peek(b, k) {
  const draw = () => {
    const c = M.convos[k], ps = c ? sorted(c).slice(-4) : [];
    clear(b, h('button', { class: 'wpeek', onclick: () => openConvo(k) }, ps.length ? ps.map(p => h('div', null, h('b', null, nick(p.author)), ' ', plain(p.content).slice(0, 140) || '…')) : h('div', { class: 'empty' }, !c || !c.loaded ? 'Loading' : c.out ? 'Join' : 'No messages yet')));
  };
  const off = on('msg:' + k, draw); shows(k, true, true); draw(); loadConvo(k);
  return () => { off(); shows(k, false, true); };
}
function pickChannel(go) {
  const find = h('input', { class: 'inp', placeholder: 'Channel', spellcheck: 'false', autocapitalize: 'off' }), list = h('div', { class: 'shl' }), where = k => ((M.groups[groupOf(k)] || {}).meta || {}).title || '';
  const draw = () => {
    const q = find.value.trim().toLowerCase(), ks = Object.values(M.groups).flatMap(g => Object.keys(g.channels || {})).filter(k => KICON[kindOf(k)] && (!q || (convoTitle(k) + ' ' + where(k)).toLowerCase().includes(q))).sort((x, y) => ((M.heads[y] || {}).recency || 0) - ((M.heads[x] || {}).recency || 0)).slice(0, 60);
    clear(list, ks.map(k => h('button', { class: 'mpk', onclick: () => { closePop(); go(k, convoTitle(k)); } }, h('span', { class: 'kic' }, KICON[kindOf(k)]), h('span', { class: 'ell' }, convoTitle(k)), h('span', { class: 'faint mono ell' }, where(k)))), ks.length ? null : h('div', { class: 'empty' }, M.ready ? 'No channels' : 'Loading'));
  };
  find.addEventListener('input', draw); find.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closePop(); } });
  const el = h('div', { class: 'pop share' }, h('div', { class: 'shf' }, find), list); draw();
  openPop(el, innerWidth / 2 - 170, 100); if (!inMobile()) find.focus(); if (!M.ready) msgLoad().then(() => { if (popEl === el) draw(); });
}
VIEWS.chat = (root, w) => VIEWS.messages(root, w, VCHAT.nest);
VIEWS.messages = (root, w, solo) => { // solo: only ever this conversation
  const st = { key: solo || (w.opts && w.opts.key) || null, thread: null, q: '', collapsed: new Set(JSON.parse(localStorage.getItem('vantage-msg-collapsed') || '[]')), narrow: false, wide: !!localStorage.getItem('vantage-msg-wide'), unread: !!localStorage.getItem('vantage-msg-unread'), people: !!localStorage.getItem('vantage-msg-people'), over: false, folded: new Set() };
  const side = h('div', { class: 'msg-side' });
  const main = h('div', { class: 'msg-main' });
  const ppl = h('div', { class: 'msg-ppl', hidden: true });
  const pane = h('div', { class: 'msg' + (solo ? ' solo in' : '') }, solo ? null : side, main, ppl);
  const here = () => w.widget ? w.hot || root.contains(document.activeElement) : WM.focus === w; // in use, so what it shows is being read
  let held = null, adm = null; // the conversation we said is on screen; the group being managed
  const manage = (f, n) => { if (adm) adm.close(); adm = manageGroup(pane, f, { done: () => { adm = null; } }); if (n) adm.editChan(n); };
  root.append(pane);
  const offs = [];

  /* sidebar */
  const filt = h('input', { class: 'inp', placeholder: 'Filter', spellcheck: 'false', oninput: () => { st.q = filt.value.trim().toLowerCase(); drawSide(); } });
  const only = h('button', { class: 'wb munr', onclick: () => { st.unread = !st.unread; st.folded.clear(); localStorage.setItem('vantage-msg-unread', st.unread ? '1' : ''); onlyState(); drawSide(); sideList.scrollTop = 0; } }, icon('unread'));
  const onlyState = () => { only.title = st.unread ? 'Show everything' : 'Show unread only'; only.classList.toggle('on', st.unread); only.setAttribute('aria-pressed', st.unread); };
  onlyState();
  filt.addEventListener('keydown', e => {
    if (e.key === 'Enter' && st.q) { const r = $('.mrow:not(.inv)', sideList); if (r) { r.click(); filt.value = st.q = ''; drawSide(); } }
    else if (e.key === 'Escape' && filt.value) { e.stopPropagation(); filt.value = st.q = ''; drawSide(); }
  });
  const sideHead = h('div', { class: 'msh' }, filt, only,
    h('button', { class: 'wb', title: 'New message', onclick: e => newMenu(e.currentTarget) }, icon('plus')));
  const sideList = h('div', { class: 'msl' });
  add(side, sideHead, sideList); sortRows(sideList, pinOrder);
  const preview = k => { const d = k !== st.key && draftOf(k); if (d) return h('span', { class: 'mdr' }, 'Draft: ' + d.slice(0, 80)); const x = M.heads[k]; if (!x || !x.latest) return ''; const p = norm(x.latest, ''); return p ? (p.author === our() && p.kind !== '/chat/notice' ? 'You: ' : '') + plain(p.content) : ''; };
  const row = (k, from) => {
    const u = M.unread[k] || 0, kd = kindOf(k);
    return h('div', { class: 'mrow' + (st.key === k ? ' on' : '') + (u ? ' un' : ''), onclick: () => select(k), title: k, oncontextmenu: e => { e.preventDefault(); convoMenu(k, e.clientX, e.clientY); } },
      kd === 'dm' ? avatar(k, 'sm') : h('span', { class: 'kic' }, KICON[kd]),
      h('div', { class: 'grow mt' }, h('div', { class: 'ml' }, from ? h('span', { class: 'ell' }, convoTitle(k)) : convoTitle(k), from ? h('span', { class: 'mfrom ell' }, from) : null, !isChan(k) && rec(k) ? h('span', { class: 'mago' }, ago(rec(k)).replace(/^\d+s$/, 'now')) : null), kd === 'dm' || kd === 'club' || kd === 'chat' ? h('div', { class: 'mp' }, preview(k)) : null),
      levelOf(k) === 'hush' ? icon('belloff', 'mq') : null,
      u ? h('span', { class: 'mcount' + (M.loud[k] ? '' : ' q') }, u > 99 ? '99+' : u) : null);
  };
  const match = (k, extra = '') => !st.q || (convoTitle(k) + ' ' + k + ' ' + extra).toLowerCase().includes(st.q);
  // unread only: what you have open stays until you move on. Typing a filter looks through everything
  const shown = k => !st.unread || st.q || M.unread[k] || k === st.key;
  const folds = () => st.unread ? st.folded : st.collapsed; // a group you keep folded still shows what you missed
  const rec = k => (M.heads[k] && M.heads[k].recency) || 0;
  let sideSig = null;
  function drawSide() {
    if (solo) return;
    if (!M.ready) return clear(sideList, h('div', { class: 'empty' }, 'Loading'));
    const out = [];
    // invites first
    const inv = [...M.dmInvites, ...clubAsks()].filter(s => match(s));
    const ginv = Object.entries(M.groupInvites || {}).filter(([f, x]) => x && (x.invites || []).length && !M.groups[f]);
    const rsvp = (k, yes) => async e => { const bs = $$('button', e.currentTarget.parentNode); bs.forEach(b => b.disabled = true); try { await answer(k, yes); await msgLoad(); if (yes) select(k); } catch { toast('Not answered', 'bad'); bs.forEach(b => b.disabled = false); } };
    if (inv.length || ginv.length) {
      out.push(h('div', { class: 'msec lbl' }, 'Invites'));
      for (const s of inv) { const club = kindOf(s) === 'club';
        out.push(h('div', { class: 'mrow inv' }, club ? h('span', { class: 'kic' }, KICON.club) : avatar(s, 'sm'), h('div', { class: 'grow ml', title: convoTitle(s) }, convoTitle(s), h('div', { class: 'mp' }, club ? 'group DM' : 'wants to message you')),
          h('button', { class: 'btn', onclick: rsvp(s, true) }, 'Accept'), h('button', { class: 'btn', title: 'Decline', onclick: rsvp(s, false) }, icon('x')))); }
      for (const [f, x] of ginv) {
        const meta = (x.preview && x.preview.meta) || {};
        out.push(h('div', { class: 'mrow inv' }, h('span', { class: 'kic' }, '◆'), h('div', { class: 'grow ml' }, meta.title || f, h('div', { class: 'mp' }, 'group invite')),
          h('button', { class: 'btn', onclick: () => joinGroup(f) }, 'Join'),
          h('button', { class: 'btn', title: 'Decline', onclick: async () => { try { await CH.poke('groups', 'invite-decline', f); } catch { toast('Not declined', 'bad'); } setTimeout(msgLoad, 800); } }, icon('x'))));
      }
    }
    // pinned, in the order they were. a channel is in its group below as well
    const gname = f => (M.groups[f] && M.groups[f].meta && M.groups[f].meta.title) || f || '';
    const top = M.pins.filter(k => !isFlag(k) && isConvo(k) && !invited(k) && match(k, gname(groupOf(k))) && shown(k));
    if (top.length) {
      out.push(secHead('pins', 'Pinned', top.reduce((a, k) => a + (M.unread[k] || 0), 0)));
      if (!folds().has('pins') || st.q) out.push(h('div', { class: 'mpins' }, top.map(k => row(k, isChan(k) ? gname(groupOf(k)) : ''))));
    }
    // direct
    const direct = [...M.dms, ...Object.keys(M.clubs).filter(inClub)].filter(k => !top.includes(k) && match(k) && shown(k)).sort((a, b) => rec(b) - rec(a));
    if (direct.length || !st.unread) out.push(secHead('dm', 'Direct', direct.reduce((a, k) => a + (M.unread[k] || 0), 0)));
    if (!folds().has('dm')) direct.forEach(k => out.push(row(k)));
    // groups: pinned, then most recent first
    const gpin = f => { const i = M.pins.indexOf(f); return i < 0 ? 1e6 : i; };
    const gs = Object.entries(M.groups).sort((a, b) => gpin(a[0]) - gpin(b[0]) || grec(b[1]) - grec(a[1]));
    for (const [f, g] of gs) {
      const order = (g['section-order'] || []).flatMap(s => (g.sections && g.sections[s] && g.sections[s].order) || []);
      const chans = [...new Set([...order, ...Object.keys(g.channels || {})])].filter(n => g.channels[n] && shown(n) && (match(n, (g.meta && g.meta.title) || '')));
      if (!chans.length && (st.unread || st.q || Object.keys(g.channels || {}).length)) continue; // one with no channels can still be managed or left
      const un = chans.reduce((a, n) => a + (M.unread[n] || 0), 0);
      out.push(secHead(f, (g.meta && g.meta.title) || f, un, g));
      if (!folds().has(f) || st.q) chans.forEach(n => out.push(row(n)));
    }
    if (/^~[a-z-]{3,}$/.test(st.q) && isShip(st.q) && !M.dms.includes(st.q)) out.push(h('div', { class: 'mrow', onclick: () => { filt.value = st.q = ''; select(st.qs, true); } }, avatar(st.qs = st.q, 'sm'), h('div', { class: 'grow ml' }, 'Message ' + st.q)));
    if (st.unread && !st.q && !Object.keys(M.unread).some(k => M.unread[k] && isConvo(k))) out.push(h('div', { class: 'empty' }, 'All caught up'));
    else if (out.length <= 1 && !direct.length && !top.length) out.push(h('div', { class: 'empty' }, st.q ? 'No matches' : 'No conversations yet'));
    // facts come in all the time: leave the list alone unless it really changed
    const sig = out.map(e => e.outerHTML).join('');
    if (sig === sideSig) return;
    sideSig = sig;
    const at = sideList.scrollTop;
    clear(sideList, out); sideList.scrollTop = at;
  }
  const grec = g => Math.max(0, ...Object.keys(g.channels || {}).map(rec));
  function secHead(id, title, un, g) {
    const set = folds(), col = set.has(id);
    return h('div', { class: 'msec', onclick: () => { col ? set.delete(id) : set.add(id); if (set === st.collapsed) localStorage.setItem('vantage-msg-collapsed', JSON.stringify([...st.collapsed])); drawSide(); },
      oncontextmenu: g ? e => { e.preventDefault(); groupMenu(id, g, e.clientX, e.clientY); } : null },
      h('span', { class: 'car' }, col ? '▸' : '▾'),
      g && g.meta && /^https:/.test(g.meta.image || '') ? h('span', { class: 'gimg', style: { backgroundImage: `url("${g.meta.image.replace(/"/g, '%22')}")` } }) : null,
      h('span', { class: 'lbl grow ell' }, title), g && M.pins.includes(id) ? icon('pin', 'mq') : null, un ? h('span', { class: 'mcount' }, un) : null);
  }
  function groupMenu(f, g, x, y) {
    menu(x, y, [{ head: (g.meta && g.meta.title) || f },
      canRun(f) ? { label: 'Manage', icon: 'gear', on: () => manage(f) } : null,
      { label: M.pins.includes(f) ? 'Unpin from top' : 'Pin to top', icon: 'pin', on: () => pinTop(f, !M.pins.includes(f)) },
      { label: 'Mark all read', icon: 'check', on: () => Object.keys(g.channels || {}).forEach(markAllRead) },
      { label: 'Alerts…', icon: 'bell', on: () => levelMenu('group:' + f, x, y) },
      { label: 'Copy group ID', icon: 'copy', on: () => navigator.clipboard.writeText(f).then(() => toast('Copied', 'ok')) },
      S.byDesk.groups ? { label: 'Open in Tlon', icon: 'pop', on: () => openApp('groups', { url: `/apps/groups/groups/${f}` }) } : null,
      '-', { label: 'Leave group', icon: 'x', danger: true, on: async () => { if (await confirmAct(`Leave ${(g.meta && g.meta.title) || f}?`)) { try { await CH.poke('groups', 'group-leave', f); if (st.key && g.channels && g.channels[st.key]) unselect(); setTimeout(msgLoad, 1500); } catch { toast('Not left', 'bad'); } } } }]);
  }
  function newMenu(btn) {
    const r = btn.getBoundingClientRect();
    menu(r.left, r.bottom + 2, [
      { label: 'New message', icon: 'msg', on: () => pickPeople('To', 'Start', startWith) },
      '-',
      { label: 'Join a group', icon: 'plus', on: () => askShip('Group ID (~host/name) or link', f => joinGroup(f)) },
      { label: 'Create a group', icon: 'layers', on: createGroup },
    ]);
  }
  function askShip(label, go) {
    const inp = h('input', { class: 'inp grow', spellcheck: 'false', autocapitalize: 'off' });
    const el = h('div', { class: 'pop', style: { width: '320px' } }, h('div', { class: 'pad' }, h('div', { class: 'lbl', style: { marginBottom: '6px' } }, label),
      h('div', { class: 'row' }, inp, h('button', { class: 'btn pri', onclick: done }, 'Go'))));
    function done() { const v = inp.value.trim(); if (!v) return; closePop(); go(v); }
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') done(); });
    openHere(el); inp.focus();
  }
  const openHere = el => { const r = (st.narrow && pane.classList.contains('in') ? main : pane).getBoundingClientRect(); openPop(el, r.left + 8, r.top + 48); };
  /* choose people by name or ship. one is a DM, more are a group DM */
  function pickPeople(label, act, go, not = []) {
    const got = []; let hits = [], at = 0;
    const inp = h('input', { class: 'inp', placeholder: 'Name or ~ship', spellcheck: 'false', autocapitalize: 'off' }), chips = h('div', { class: 'ppc' }), list = h('div', { class: 'ppl' }), ok = h('button', { class: 'btn pri', onclick: () => done() }, act);
    const known = [...new Set([...M.dms, ...PALS.list.filter(p => !p.theirs).map(p => p.ship), ...Object.keys(M.contacts).filter(s => M.contacts[s].nickname)])].filter(s => s !== our() && !not.includes(s));
    const take = s => { if (!got.includes(s)) got.push(s); inp.value = ''; at = 0; draw(); inp.focus(); };
    const draw = () => {
      const q = inp.value.trim().toLowerCase(), sq = q.replace(/^~/, ''), typed = q && isShip('~' + sq) ? '~' + sq : null;
      hits = known.filter(s => !got.includes(s) && (!q || nick(s).toLowerCase().includes(q) || s.slice(1).startsWith(sq))).slice(0, 7);
      if (typed && !hits.includes(typed) && !got.includes(typed) && !not.includes(typed) && typed !== our()) hits = [typed, ...hits.slice(0, 6)];
      at = Math.min(at, Math.max(0, hits.length - 1)); ok.disabled = !got.length && !typed;
      clear(chips, got.map(s => h('button', { class: 'ppx', title: 'Remove', onclick: () => { got.splice(got.indexOf(s), 1); draw(); inp.focus(); } }, nick(s), icon('x')))); chips.hidden = !got.length;
      clear(list, hits.length ? hits.map((s, i) => h('button', { class: 'mpk' + (i === at && q ? ' on' : ''), onclick: () => take(s) }, avatar(s, 'sm'), h('span', { class: 'ell' }, nick(s)), (M.contacts[s] || {}).nickname ? h('span', { class: 'faint mono ell' }, shortShip(s)) : null)) : h('div', { class: 'empty' }, q ? 'No one by that name' : 'Type a ship'));
    };
    const done = () => { const q = inp.value.trim().toLowerCase().replace(/^~?/, '~'); if (isShip(q) && q !== our() && !got.includes(q) && !not.includes(q)) got.push(q); if (!got.length) return; closePop(); go(got); };
    inp.addEventListener('input', () => { at = 0; draw(); });
    inp.addEventListener('keydown', e => {
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (d && hits.length) { e.preventDefault(); at = (at + d + hits.length) % hits.length; draw(); }
      else if (e.key === 'Enter') { e.preventDefault(); inp.value.trim() && hits[at] ? take(hits[at]) : done(); }
      else if (e.key === 'Backspace' && !inp.value && got.length) { got.pop(); draw(); }
    });
    draw(); openHere(h('div', { class: 'pop ppk' }, h('div', { class: 'lbl' }, label), chips, h('div', { class: 'row' }, inp, ok), list)); inp.focus();
  }
  async function startWith(ss) {
    if (ss.length === 1) return select(ss[0], true);
    const id = uvOf(crypto.getRandomValues(new Uint8Array(15)).reduce((a, b) => a * 256n + BigInt(b), 1n));
    try { await CH.poke('chat', 'chat-club-create', { id, hive: ss }); await msgLoad(); select(id); } catch { toast('Could not create', 'bad'); }
  }
  function rename(k) {
    const c = M.clubs[k], inp = h('input', { class: 'inp grow', value: (c.meta && c.meta.title) || '', placeholder: 'Name', maxlength: 80 });
    const go = async () => { closePop(); try { await clubPoke(k, { meta: { description: '', image: '', cover: '', ...c.meta, title: inp.value.trim() } }); await msgLoad(); if (st.key === k) drawMain(); } catch { toast('Not renamed', 'bad'); } };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    openHere(h('div', { class: 'pop ppk' }, h('div', { class: 'lbl' }, 'Name of this group DM'), h('div', { class: 'row' }, inp, h('button', { class: 'btn pri', onclick: go }, 'Save')))); inp.select();
  }
  async function leave(k) {
    const club = kindOf(k) === 'club';
    if (!await confirmAct(club ? `Leave ${convoTitle(k)}?` : `Remove your conversation with ${nick(k)}? The messages go from this ship; theirs stay.`)) return;
    try { await answer(k, false); M.dms = M.dms.filter(x => x !== k); delete M.clubs[k]; delete M.convos[k]; delete M.heads[k]; keepDraft(k, ''); if (M.pins.includes(k)) pinTop(k, false); if (hasIcon(k)) pinIcon(k, false); if (st.key === k && !solo) unselect(); setTimeout(msgLoad, 800); } catch { toast(club ? 'Not left' : 'Not removed', 'bad'); }
  }
  function unselect() { if (held) shows(held, false, w.widget); held = null; st.key = null; st.thread = null; w.opts = {}; frame = null; watchKey(); pane.classList.remove('in'); drawSide(); drawMain(); drawPeople(); }
  function convoMenu(k, x, y) {
    const kd = kindOf(k), f = isChan(k) && groupOf(k), c = M.clubs[k];
    menu(x, y, [
      M.unread[k] ? { label: 'Mark all read', icon: 'check', on: () => markAllRead(k) } : null,
      isConvo(k) && !invited(k) ? { label: M.pins.includes(k) ? 'Unpin from top' : 'Pin to top', icon: 'pin', on: () => pinTop(k, !M.pins.includes(k)) } : null,
      isConvo(k) && !invited(k) && k !== VCHAT.nest ? { label: hasIcon(k) ? 'Unpin from Vantage' : 'Pin to Vantage', icon: 'grid', on: () => pinIcon(k, !hasIcon(k)) } : null,
      { label: 'Alerts…', icon: 'bell', on: () => levelMenu(k, x, y) },
      k === st.key ? { label: 'Refresh', icon: 'refresh', on: () => loadConvo(k) } : null,
      kd === 'dm' && k !== our() ? { label: 'Their apps', icon: 'store', on: () => openSys('center', { tab: 'get', ship: k }) } : null,
      kd === 'club' ? { label: 'Add people…', icon: 'plus', on: () => pickPeople('Add to ' + convoTitle(k), 'Add', async ss => { try { for (const s of ss) await clubPoke(k, { hive: { by: our(), for: s, add: true } }); toast('Invited', 'ok'); setTimeout(msgLoad, 600); } catch { toast('Not invited', 'bad'); } }, [...(c.team || []), ...(c.hive || [])]) } : null,
      kd === 'club' ? { label: 'Rename…', icon: 'file', on: () => rename(k) } : null,
      f && canRun(f) && !solo ? { label: 'Manage channel', icon: 'gear', on: () => manage(f, k) } : null,
      f && M.groups[f] && !solo ? { label: 'Group…', icon: 'layers', on: () => groupMenu(f, M.groups[f], x, y) } : null,
      kd === 'dm' && M.dms.includes(k) || kd === 'club' ? '-' : null,
      kd === 'dm' && M.dms.includes(k) ? { label: 'Remove', icon: 'x', danger: true, on: () => leave(k) } : kd === 'club' ? { label: 'Leave', icon: 'x', danger: true, on: () => leave(k) } : null]);
  }

  /* main */
  let drawId = 0, scroller = null, stick = true, frame = null, placed = false;
  const comps = {}; // one composer per conversation or thread, kept while others' messages redraw the list
  async function select(k, fresh) {
    if (solo && k !== solo) return openConvo(k);
    if (adm) adm.close();
    if (held) shows(held, false, w.widget);
    held = k; shows(k, true, w.widget);
    stick = true; scroller = null; // open at the newest
    if (st.key !== k) for (const x in comps) delete comps[x];
    if (st.key !== k) { st.over = false; pplAll = false; pplFind.value = ''; }
    st.key = k; st.thread = null; w.opts = { key: k }; frame = null; placed = false; st.full = false; st.seen = null;
    st.mark = M.unread[k] ? M.first[k] : null; st.read = false; // the line above what's new
    const replies = threadsLeft(k) && M.unread[k] <= threadsLeft(k); // nothing new but replies: go to them
    watchKey();
    if (fresh && kindOf(k) === 'dm' && !M.dms.includes(k)) M.dms = [k, ...M.dms]; // shows until the first message makes it real
    pane.classList.add('in'); // narrow: show it right away, loading or not
    drawSide(); drawMain(); sideState();
    if (!M.convos[k] || !M.convos[k].loaded) await loadConvo(k); else loadConvo(k).then(() => { if (st.key === k) st.full = true; });
    if (st.key !== k) return;
    seen();
    if (M.jump) jumpTo(); else if (replies) nextThread();
  }
  /* what's on screen counts as read */
  let again = 0;
  function seen() {
    const c = M.convos[st.key];
    if (!c || !c.loaded || document.hidden || !here() || (st.narrow && !pane.classList.contains('in'))) return;
    st.read = true;
    if (!markConvoRead(st.key)) { clearTimeout(again); again = setTimeout(seen, 3100); }
    const p = st.thread && c.posts.get(st.thread); if (p) markThreadRead(st.key, p);
  }
  function nextThread() {
    const id = Object.keys((M.threads || {})[st.key] || {}).sort((a, b) => unDot(a.split('/').pop()) < unDot(b.split('/').pop()) ? -1 : 1)[0];
    if (id) { M.jump = { k: st.key, id, thread: true }; jumpTo(); }
  }
  function drawThreads() {
    const ts = (M.threads || {})[st.key] || {}; // may be heard of after the messages are drawn
    $$('.mreplies', main).forEach(b => b.classList.toggle('n', !!ts[b.dataset.t]));
    const el = $('.mth', main), n = threadsLeft(st.key || ''); if (!el || el._n === n) return; el._n = n;
    clear(el, n ? h('button', { class: 'btn', title: 'Open the thread', onclick: nextThread }, n + ' new ' + (n === 1 ? 'reply' : 'replies')) : null);
  }
  // renamed, someone joined: the header says so without waiting for a message
  const headSig = k => convoTitle(k) + '|' + (kindOf(k) === 'club' ? ((M.clubs[k] || {}).team || []).length : isChan(k) ? convoFace(k).img : '');
  function drawMain() {
    const my = ++drawId; typed = document.activeElement;
    const k = st.key;
    if (!k) return clear(main, M.ready ? h('div', { class: 'empty', style: { margin: 'auto' } }, 'Pick a conversation') : busy());
    const kd = kindOf(k), c = M.convos[k];
    const g = isChan(k) && M.groups[groupOf(k)], face = g && convoFace(k).img; st.head = headSig(k); // the list has the # that says it's a channel
    const head = h('div', { class: 'mhead' },
      solo ? null : h('button', { class: 'wb sidebtn' + (st.wide ? ' acc' : ''), title: st.wide ? 'Show the list' : 'Hide the list', onclick: toggleSide }, icon('side')),
      solo ? null : h('button', { class: 'wb back', title: 'Back', onclick: () => pane.classList.remove('in') }, '‹'),
      kd === 'dm' ? avatar(k) : face ? h('span', { class: 'mav', style: { backgroundImage: `url("${face.replace(/["\\\n]/g, encodeURIComponent)}")` } }) : h('span', { class: 'kic big' }, KICON[kd]),
      h('div', { class: 'grow mhn' }, h('div', { class: 'mtitle' }, convoTitle(k)),
        h('div', { class: 'faint mono', style: { fontSize: '10px' } }, kd === 'dm' ? k : kd === 'club' ? plural(((M.clubs[k] || {}).team || []).length, 'member') : ((g && g.meta && g.meta.title) || groupOf(k) || (k === VCHAT.nest ? VCHAT.group : k.split('/')[1])) + ' · ' + { chat: 'chat', diary: 'notebook', heap: 'gallery' }[kd])),
      h('span', { class: 'mth' }),
      h('button', { class: 'wb lvl', title: 'Alerts', onclick: e => { const r = e.currentTarget.getBoundingClientRect(); levelMenu(k, r.left - 120, r.bottom + 2); } }, icon(levelOf(k) === 'hush' ? 'belloff' : 'bell')),
      !solo && isChan(k) && canRun(groupOf(k)) ? h('button', { class: 'wb mgear', title: 'Manage channel', onclick: () => manage(groupOf(k), k) }, icon('gear')) : null,
      readersOf(k) ? h('button', { class: 'wb pplbtn', title: 'Who can read this', onclick: togglePeople }, icon('users')) : null,
      h('button', { class: 'wb mmore', title: 'More', onclick: e => { const r = e.currentTarget.getBoundingClientRect(); convoMenu(k, r.right - 190, r.bottom + 2); } }, icon('dots')));
    // a channel we aren't in: nothing to read or write yet
    if (c && c.loaded && c.out) { frame = null; clear(main, head, joinCard(k)); return drawPeople(); }
    const body = h('div', { class: 'mbody' }), talk = kd === 'chat' || kd === 'dm' || kd === 'club';
    body.addEventListener('load', () => { if (stick && body === scroller) body.scrollTop = body.scrollHeight; }, true); // pictures arrive late
    if (talk && frame && frame.k === k && frame.thread === st.thread && frame.col.isConnected && (!st.thread || c.posts.has(st.thread))) {
      // same conversation: change what's said, leave the composer (and the keyboard) alone
      frame.head.replaceWith(head); frame.body.replaceWith(body); Object.assign(frame, { head, body });
      if (frame.tb) { const b = threadBody(k, st.thread, frame.tb); frame.tb.replaceWith(b); frame.tb = b; }
    } else {
      const jump = h('div', { class: 'mjw' }), col = h('div', { class: 'mcol' }, body, talk ? jump : null, talk ? composerFor(k) : null), th = st.thread ? threadPane(k, st.thread) : null;
      if (talk) dropPictures(col, fs => composerFor(k).addPics(fs));
      clear(main, head, h('div', { class: 'mcols' }, col, th && th.el));
      frame = talk ? { k, thread: st.thread, head, body, col, jump, tb: th && th.tb } : null;
    }
    drawThreads(); drawPeople();
    if (!c || !c.loaded) return add(body, busy());
    if (kd === 'diary') return notebook(body, k, c, my);
    if (kd === 'heap') return gallery(body, k, c, my);
    chatList(body, k, c);
  }
  function chatList(body, k, c) {
    const list = h('div', { class: 'mlist' });
    const ps = [...sorted(c), ...outFor(k)];
    if (c.older) list.append(h('button', { class: 'btn older', onclick: older }, 'Load older'));
    if (!ps.length) list.append(h('div', { class: 'empty' }, 'No messages yet. Say hi.'));
    let prev = null, day = '', line = null, left = st.mark && !st.mark.t ? st.mark.n : 0;
    const others = ps.filter(p => p.author !== our() && !p.out), first = !st.mark ? null : st.mark.t ? others.find(p => p.sort >= st.mark.t) : others[Math.max(0, others.length - left)];
    for (const p of ps) {
      const d = new Date(p.sent).toDateString();
      if (d !== day) { day = d; list.append(h('div', { class: 'mday' }, h('span', null, new Date(p.sent).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: new Date(p.sent).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined })))); prev = null; }
      if (p === first) { list.append(line = h('div', { class: 'mday mnew' }, h('span', null, 'New'))); prev = null; }
      const cont = prev && !isNote(prev) && !isNote(p) && prev.author === p.author && p.sent - prev.sent < 5 * 60e3;
      list.append(msgEl(k, p, cont));
      prev = p;
    }
    const real = ps.filter(p => !p.out); // what's on its way has no place in the order yet
    if (!placed && c.loaded && line) st.seen = ps[ps.indexOf(first) - 1] ? ps[ps.indexOf(first) - 1].sort : 0n;
    const at = scroller ? scroller._at || 0 : 0; // a redraw keeps your place
    body.append(list);
    scroller = body; body._at = at;
    const settle = () => {
      if (body !== scroller) return;
      stick = body.scrollHeight - body.scrollTop - body.clientHeight < 60;
      if (stick && real.length) st.seen = real[real.length - 1].sort;
      drawJump(c);
    };
    requestAnimationFrame(() => {
      if (body !== scroller) return; // drawn again already
      const fresh = !placed; if (line || !st.mark || st.full) placed = true; // the new ones may still be on their way
      const to = M.jump && M.jump.k === k ? $(`[data-id="${M.jump.id}"]`, list) : null;
      if (to) { M.jump = null; body.scrollTop = to.offsetTop - body.clientHeight / 3; to.classList.add('flash'); }
      else if (fresh && line && line.offsetTop < body.scrollHeight - body.clientHeight) body.scrollTop = Math.max(41, line.offsetTop - 12); // start where you left off
      else body.scrollTop = stick ? body.scrollHeight : at;
      body._at = body.scrollTop; settle();
    });
    body.addEventListener('scroll', () => {
      if (body !== scroller) return;
      body._at = body.scrollTop;
      settle();
      if (body.scrollTop < 40 && c.older && !c.busy) older();
    });
    async function older() {
      c.busy = true; const h0 = body.scrollHeight;
      await loadConvo(k, true); c.busy = false;
      requestAnimationFrame(() => { if (scroller) scroller.scrollTop = scroller.scrollHeight - h0; });
    }
  }
  function drawJump(c) {
    if (!frame || !frame.jump) return;
    const n = stick ? 0 : [...c.posts.values()].filter(p => p.author !== our() && st.seen != null && p.sort > st.seen).length, sig = stick ? '' : String(n);
    if (frame.sig === sig) return; frame.sig = sig;
    clear(frame.jump, stick ? null : h('button', { class: 'mjump' + (n ? ' n' : ''), title: 'Newest', onclick: () => { stick = true; if (scroller) scroller.scrollTop = scroller.scrollHeight; } }, n ? n + ' new ' : null, '↓'));
  }
  /* go to a quoted post, loading further back if need be */
  async function jumpTo() {
    const j = M.jump; if (!j || j.k !== st.key) return;
    for (let i = 0; i < (j.thread ? 24 : 8) && M.jump === j; i++) {
      const c = M.convos[j.k]; if (!c) return;
      const p = j.thread ? [...c.posts.values()].find(x => threadId(j.k, x) === j.id) : c.posts.get(j.id);
      if (p) j.id = p.key;
      if (p) { if (kindOf(j.k) === 'diary') { M.jump = null; return readNote(j.k, p); } if (kindOf(j.k) === 'heap') { M.jump = null; return galOpen(j.k, p); } stick = false; return j.thread ? openThread(p) : drawMain(); }
      if (c.loaded && !c.older) break;
      if (!await loadConvo(j.k, !!c.loaded) && c.loaded) break;
    }
    if (M.jump === j) { M.jump = null; toast('That post is too far back', 'bad'); }
  }
  function outEl(k, p, cont) {
    return h('div', { class: 'm mine out' + (cont ? ' cont' : '') + (p.err ? ' err' : ''), 'data-id': p.key },
      cont ? h('span', { class: 'mtime-s' }) : face(p.author),
      h('div', { class: 'mbd' }, cont ? null : h('div', { class: 'mwho' }, h('span', { class: 'mname' }, nick(p.author)), h('span', { class: 'mtime' }, fmtT(p.sent))), story(p.content),
        p.err ? h('div', { class: 'mfail' }, 'Not sent', h('button', { onclick: () => sendOut(k, p) }, 'Try again'), h('button', { onclick: () => dropOut(k, p) }, 'Discard')) : null));
  }
  function quote(k, p, parent) {
    const to = composerFor(k, st.thread ? parent || M.convos[k].posts.get(st.thread) : null);
    if (isChan(k)) to.addBlock({ block: { cite: { chan: { nest: k, where: `/msg/${parent ? parent.id + '/' : ''}${p.id}` } } } }, nick(p.author) + ': ' + plain(p.content).slice(0, 40));
    else to.addText(plain(p.content).slice(0, 300).split('\n').map(l => '> ' + l).join('\n') + '\n');
  }
  function msgEl(k, p, cont, parent) {
    const me = our();
    if (p.out) return outEl(k, p, cont);
    if (isNote(p)) return h('div', { class: 'mnote', 'data-id': p.key, title: new Date(p.sent).toLocaleString() }, plain(p.content));
    const el = h('div', { class: 'm' + (cont ? ' cont' : '') + (p.author === me ? ' mine' : ''), 'data-id': p.key,
      onclick: e => { // no hover on touch: tap a message for its actions
        if (!TOUCH.matches || e.target.closest('a, button, .mname, .mention, .mav, .cite')) return;
        const was = el.classList.contains('tap'); $$('.m.tap', pane).forEach(x => x.classList.remove('tap')); el.classList.toggle('tap', !was);
      } },
      cont ? h('span', { class: 'mtime-s', title: new Date(p.sent).toLocaleString() }, fmtT(p.sent)) : face(p.author),
      h('div', { class: 'mbd' },
        cont ? null : h('div', { class: 'mwho' }, h('span', { class: 'mname', title: p.author, onclick: e => profile(p.author, e.currentTarget) }, nick(p.author)), h('span', { class: 'mtime', title: new Date(p.sent).toLocaleString() }, fmtT(p.sent)), p.edited ? h('span', { class: 'mtime' }, 'edited') : null),
        story(p.content),
        cont && p.edited ? h('span', { class: 'mtime' }, 'edited') : null,
        reactsEl(k, p, parent),
        !parent && p.replyCount ? h('button', { class: 'mreplies' + (((M.threads || {})[k] || {})[threadId(k, p)] ? ' n' : ''), 'data-t': threadId(k, p), onclick: () => openThread(p) }, h('span', { class: 'rav' }, p.lastRepliers.slice(0, 3).map(s => avatar(s, 'xs'))), `${p.replyCount} ${p.replyCount === 1 ? 'reply' : 'replies'}`) : null),
      h('div', { class: 'macts' },
        h('button', { class: 'wb', title: 'React', onclick: e => emojiPick(e.currentTarget, em => react(k, p, em, parent).catch(() => toast('Not added', 'bad'))) }, '☺'),
        !parent ? h('button', { class: 'wb', title: 'Reply in thread', onclick: () => openThread(p) }, icon('msg')) : null,
        h('button', { class: 'wb', title: 'More', onclick: e => { const r = e.currentTarget.getBoundingClientRect(); menu(r.left - 140, r.bottom, [
          !isChan(k) || kindOf(k) === 'chat' ? { label: 'Quote', icon: 'msg', on: () => quote(k, p, parent) } : null,
          { label: 'Copy text', icon: 'copy', on: () => navigator.clipboard.writeText((toText(p.content) || {}).text || plain(p.content)).then(() => toast('Copied', 'ok'), () => toast('Not copied', 'bad')) },
          p.author !== me ? { label: 'Message ' + nick(p.author), icon: 'msg', on: () => select(p.author, true) } : null,
          canEdit(k, p) ? { label: 'Edit', icon: 'file', on: () => composerFor(k, parent || (st.thread === p.key && !parent && el.closest('.mthread') ? p : null)).edit(p, parent) } : null,
          p.author === me || canRun(groupOf(k)) ? '-' : null,
          p.author === me || canRun(groupOf(k)) ? { label: 'Delete', icon: 'x', danger: true, on: async () => { if (await confirmAct(p.author === me ? 'Delete this message?' : `Delete this message from ${nick(p.author)} for everyone?`)) delPost(k, p, parent).catch(() => toast('Delete failed', 'bad')); } } : null]); } }, icon('dots'))));
    return el;
  }
  const isNote = p => p.kind === '/chat/notice';
  const face = s => { const a = avatar(s); a.classList.add('go'); a.onclick = e => profile(s, e.currentTarget); return a; };
  const canEdit = (k, p) => p.author === our() && isChan(k) && !!toText(p.content);
  function reactsEl(k, p, parent) {
    const by = {};
    for (const [s, e] of Object.entries(p.reacts || {})) (by[e] = by[e] || []).push(s);
    const es = Object.entries(by);
    if (!es.length) return null;
    return h('div', { class: 'mreacts' }, es.map(([e, ss]) => h('button', { class: 'mreact' + (ss.includes(our()) ? ' mine' : ''), title: ss.map(nick).join(', '), onclick: () => react(k, p, e, parent).catch(() => toast('Failed', 'bad')) }, reactGlyph(e), h('span', null, ss.length))));
  }
  function emojiPick(btn, go) {
    const inp = h('input', { class: 'inp', placeholder: 'any', style: { width: '54px' }, onkeydown: e => { if (e.key === 'Enter' && inp.value.trim()) { closePop(); go(inp.value.trim()); } } });
    const el = h('div', { class: 'pop epick' }, QUICK.map(em => h('button', { onclick: () => { closePop(); go(em); } }, em)), inp);
    popUnder(btn, el);
  }

  /* composer */
  function composerFor(k, parent) { const id = k + (parent ? ':' + parent.id : ''); return comps[id] || (comps[id] = composer(k, parent)); }
  const hold = () => { if (stick && scroller) scroller.scrollTop = scroller.scrollHeight; }; // the newest stays in view when the room for it changes
  function composer(k, parent) {
    const ta = h('textarea', { class: 'mcomp', rows: 1, placeholder: parent ? (kindOf(k) === 'diary' || kindOf(k) === 'heap' ? 'Comment' : 'Reply') : 'Message ' + convoTitle(k), spellcheck: 'true' });
    const dk = k + (parent ? ':' + parent.id : ''), draftKey = 'vantage-draft:' + dk;
    ta.value = localStorage.getItem(draftKey) || '';
    let sending = false, atts = [], editing = null, picks = [], pick = 0, from = 0;
    const strip = h('div', { class: 'matts' }), list = h('div', { class: 'mpick' }), btn = h('button', { class: 'btn pri', onclick: () => send(), title: 'Send (Enter) · newline (Shift+Enter)' }, 'Send');
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight + 2) + 'px'; ta.style.overflowY = ta.scrollHeight > 158 ? 'auto' : 'hidden'; hold(); };
    const busyUp = () => atts.some(a => a.p !== undefined && !a.block && !a.err);
    const drawAtts = () => {
      clear(strip, editing ? h('div', { class: 'medit' }, icon('file'), h('span', { class: 'grow' }, 'Editing'), h('button', { class: 'wb', title: 'Cancel (Esc)', onclick: stopEdit }, icon('x'))) : null,
        atts.map(a => h('div', { class: 'matt' + (a.err ? ' err' : ''), title: a.err || a.name || '' },
          a.thumb ? h('img', { src: a.thumb, alt: '' }) : h('span', { class: 'mono' }, a.label), a.bar = a.block || a.err ? null : h('i', { style: { width: (a.p || 0) * 100 + '%' } }),
          h('button', { title: 'Remove', onclick: () => { atts = atts.filter(x => x !== a); drawAtts(); } }, icon('x')))));
      btn.disabled = sending || busyUp(); btn.textContent = editing ? 'Save' : 'Send';
    };
    async function addPics(files) {
      const add = files.map(f => ({ name: f.name, file: f, p: 0, thumb: URL.createObjectURL(f) }));
      atts.push(...add); drawAtts();
      for (const a of add) {
        try { const r = await putPicture(a.file, p => { a.p = p; if (a.bar) a.bar.style.width = p * 100 + '%'; }); a.block = r.block; if (r.hidden) toast('Uploaded, but the bucket isn’t public: others may not see it', 'bad'); }
        catch (e) { a.err = e.message; toast(e.message, 'bad'); }
        drawAtts();
      }
      ta.focus();
    }
    /* keep: true puts blocks we can't draw as text back where they were */
    const chip = (v, pre) => ({ block: v.block, pre, thumb: v.block.image && /^https?:/.test(v.block.image.src) ? v.block.image.src : null, label: blockName(v) });
    function edit(p, par) {
      const t = toText(p.content); if (!t) return;
      if (editing) stopEdit();
      editing = { p, par, was: ta.value, atts }; atts = [...t.pre.map(v => chip(v, true)), ...t.post.map(v => chip(v, false))];
      ta.value = t.text; drawAtts(); hidePicks(); grow(); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    }
    function stopEdit() { if (!editing) return; ta.value = editing.was; atts = editing.atts; editing = null; drawAtts(); grow(); }
    const send = async () => {
      const t = ta.value.trim(); if (sending || busyUp()) return;
      const good = atts.filter(a => a.block), blk = pre => good.filter(a => !!a.pre === pre).map(a => ({ block: a.block }));
      if (!t && !good.length) return;
      const content = [...blk(true), ...(t ? toStory(t) : []), ...blk(false)];
      if (!editing) { // goes up at once; if it doesn't get there it says so, and can be sent again
        ta.value = ''; atts = []; keepDraft(dk, ''); hidePicks(); drawAtts(); grow();
        if (!parent) { stick = true; st.mark = null; }
        say(k, content, parent); ta.focus(); return;
      }
      sending = true; drawAtts();
      try { const e = editing; await editPost(k, e.p, e.par, content); stopEdit(); } catch { toast('Not changed', 'bad'); }
      sending = false; drawAtts(); ta.focus(); grow();
    };
    /* @mentions: a list above the box while you type a name */
    function hidePicks() { if (picks.length) { picks = []; clear(list); } }
    function look() {
      const m = /(?:^|[\s(])([@~])([^\s@~]{0,24})$/.exec(ta.value.slice(0, ta.selectionStart));
      if (!m || (m[1] === '~' && !m[2])) return hidePicks();
      const got = findPeople(k, m[2]);
      if (!got.length || (m[1] === '~' && got.includes('~' + m[2]))) return hidePicks();
      if (got.join() !== picks.join()) pick = 0;
      picks = got; from = ta.selectionStart - m[2].length - 1; drawPicks();
    }
    const drawPicks = () => clear(list, picks.map((s, i) => h('button', { class: 'mpk' + (i === pick ? ' on' : ''), onpointerdown: e => e.preventDefault(), onclick: () => take(s) },
      avatar(s, 'sm'), h('span', { class: 'ell' }, nick(s)), (M.contacts[s] || {}).nickname ? h('span', { class: 'faint mono ell' }, shortShip(s)) : null)));
    function take(s) {
      const end = ta.selectionStart, rest = ta.value.slice(end), put = s + (/^\s/.test(rest) ? '' : ' ');
      ta.value = ta.value.slice(0, from) + put + rest; const at = from + put.length;
      hidePicks(); ta.focus(); ta.setSelectionRange(at, at); if (!editing) keepDraft(dk, ta.value); grow();
    }
    ta.addEventListener('input', () => { if (!editing) keepDraft(dk, ta.value); grow(); look(); });
    ta.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== ta) hidePicks(); }, 150));
    ta.addEventListener('paste', e => { const ps = pictures((e.clipboardData && e.clipboardData.files) || []); if (ps.length && !e.clipboardData.getData('text/plain')) { e.preventDefault(); addPics(ps); } });
    ta.addEventListener('keydown', e => {
      if (e.isComposing) return;
      if (picks.length) {
        const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (d) { e.preventDefault(); pick = (pick + d + picks.length) % picks.length; return drawPicks(); }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); return take(picks[pick]); }
        if (e.key === 'Escape') return hidePicks();
      }
      if (e.key === 'Escape' && editing) return stopEdit();
      if (e.key === 'Escape' && parent && !ta.value && !atts.length && st.thread) { e.stopPropagation(); st.thread = null; drawMain(); return void composerFor(k).focusIn(); }
      if (e.key === 'ArrowUp' && !ta.value && !atts.length && isChan(k)) { // edit the last thing you said
        const c = M.convos[k] || { posts: new Map() }, top = parent && c.posts.get(parent.key);
        const p = (parent ? [...((top || {}).replies || [])] : sorted(c)).reverse().find(x => x.author === our());
        if (p && canEdit(k, p)) { e.preventDefault(); edit(p, top); } return;
      }
      if (e.key === 'Enter' && !e.shiftKey && !TOUCH.matches) { e.preventDefault(); send(); }
    });
    setTimeout(() => { grow(); if (!parent && !TOUCH.matches && document.activeElement === document.body) ta.focus(); }, 0);
    const el = h('div', { class: 'mcompw' }, list, strip, h('button', { class: 'wb mpic', title: 'Picture', onclick: () => pickPictures(addPics) }, icon('image')), ta, btn);
    return Object.assign(el, { addPics, edit, addBlock: (v, label) => { atts.push({ block: v.block, label }); drawAtts(); ta.focus(); }, addText: t => { ta.value = t + ta.value; keepDraft(dk, ta.value); grow(); ta.focus(); }, focusIn: () => ta.focus() });
  }

  /* threads */
  // hide the list to give the conversation the whole window (kept per device; narrow windows show one at a time anyway)
  function toggleSide() { st.wide = !st.wide; localStorage.setItem('vantage-msg-wide', st.wide ? '1' : ''); sideState(); }
  function sideState() { pane.classList.toggle('wide', !!(st.wide && st.key)); const b = $('.sidebtn', main); if (b) { b.title = st.wide ? 'Show the list' : 'Hide the list'; b.classList.toggle('acc', !!st.wide); } }
  function openThread(p) { st.thread = p.key; seen(); drawMain(); }

  /* who can read this. beside the conversation where there's room, over it where there isn't
     (only the first is remembered) */
  let pplSig = null, pplAll = false;
  const pplOn = () => !w.widget && !!st.key && (st.narrow ? !!st.over : st.people && !(st.thread && pane.clientWidth < 1000)) && !!readersOf(st.key);
  function togglePeople() {
    if (st.narrow) st.over = !st.over;
    else if (st.people && !pplOn()) { st.thread = null; drawMain(); } // it was hidden behind a thread
    else { st.people = !st.people; localStorage.setItem('vantage-msg-people', st.people ? '1' : ''); }
    drawPeople();
  }
  const pplFind = h('input', { class: 'inp', placeholder: 'Filter', spellcheck: 'false', autocapitalize: 'off', oninput: () => { pplAll = false; drawPeople(); } });
  const pplN = h('span', { class: 'lbl grow ell' }), pplList = h('div', { class: 'ppll' });
  add(ppl, h('div', { class: 'mhead sm' }, pplN, h('button', { class: 'wb', title: 'Close', onclick: togglePeople }, icon('x'))), h('div', { class: 'pplf' }, pplFind), pplList);
  function drawPeople() {
    const yes = pplOn(), b = $('.pplbtn', main); ppl.hidden = !yes;
    if (b) { b.classList.toggle('acc', yes); b.setAttribute('aria-pressed', yes); }
    if (!yes) { pplSig = null; clear(pplList); return; } // drawn afresh when it's next opened
    const r = readersOf(st.key), g = r.f && M.groups[r.f], few = r.ships.length <= 12;
    if (few) pplFind.value = ''; pplFind.parentNode.hidden = few;
    const q = pplFind.value.trim().toLowerCase(), hit = s => !q || (s + ' ' + nick(s)).toLowerCase().includes(q), name = {};
    for (const s of r.ships) name[s] = nick(s).replace(/^~/, '').toLowerCase();
    const known = s => +!!(M.contacts[s] || {}).nickname, ss = r.ships.filter(hit).sort((a, b) => known(b) - known(a) || (name[a] < name[b] ? -1 : 1));
    const host = r.f && hostOf(r.f), boss = r.f ? ss.filter(s => runsGroup(r.f, s)).sort((a, b) => (b === host) - (a === host)) : [], rest = ss.filter(s => !boss.includes(s));
    const roles = s => g ? (((g.seats || {})[s] || {}).roles || []).filter(x => !(g.admins || []).includes(x)).map(x => ((g.roles || {})[x] || {}).title || x).join(', ') : '';
    const max = pplAll ? Infinity : 150, sig = JSON.stringify([st.key, pplAll, r.ships.length, r.open, r.roles, boss.map(s => [s, nick(s), picOf(s), roles(s)]), rest.slice(0, max).map(s => [s, nick(s), picOf(s), roles(s), !!sigilUrl(s)]), rest.length, r.asked]);
    if (sig === pplSig) return;
    const same = pplSig && JSON.parse(pplSig)[0] === st.key, at = same ? pplList.scrollTop : 0; pplSig = sig;
    pplN.textContent = plural(r.ships.length, 'person', 'people'); pplN.title = r.roles && r.roles.length ? 'Only ' + r.roles.map(x => ((g.roles || {})[x] || {}).title || x).join(', ') + ' and admins' : '';
    const row = s => h('button', { class: 'pplr', title: s, onclick: e => profile(s, e.currentTarget) }, avatar(s, 'sm'), h('span', { class: 'grow ell' }, nick(s)), s === host ? h('span', { class: 'faint' }, 'host') : roles(s) ? h('span', { class: 'faint ell pplro' }, roles(s)) : null);
    const part = (l, xs) => xs.length ? [h('div', { class: 'lbl pplh' }, l), xs.map(row)] : null;
    clear(pplList, part('Admins', boss), part(r.f ? 'Members' : 'People', rest.slice(0, max)), rest.length > max ? h('button', { class: 'btn older', onclick: () => { pplAll = true; drawPeople(); } }, 'Show ' + (rest.length - max) + ' more') : null,
      part('Invited', (r.asked || []).filter(hit)), ss.length || (r.asked || []).some(hit) ? null : h('div', { class: 'empty' }, 'No matches'));
    pplList.scrollTop = at; meet([...boss, ...rest.slice(0, 150)]);
  }
  function threadPane(k, pk) {
    const c = M.convos[k], p = c && c.posts.get(pk);
    if (!p) return null;
    const tb = threadBody(k, pk);
    return { tb, el: h('div', { class: 'mthread' },
      h('div', { class: 'mhead sm' }, h('span', { class: 'lbl grow' }, 'Thread'), h('button', { class: 'wb', onclick: () => { st.thread = null; drawMain(); } }, icon('x'))),
      tb, composerFor(k, p)) };
  }
  function threadBody(k, pk, old) {
    const p = M.convos[k].posts.get(pk), end = !old || old.scrollHeight - old.scrollTop - old.clientHeight < 60, was = old ? old.scrollTop : 0;
    const rs = [...p.replies, ...outFor(k, pk)], mine = rs.length && rs[rs.length - 1].out && !rs[rs.length - 1].err;
    const list = h('div', { class: 'mlist' }, msgEl(k, p, false, null), h('div', { class: 'mday' }, h('span', null, rs.length ? plural(rs.length, 'reply', 'replies') : 'No replies yet')),
      rs.map((r, i) => msgEl(k, r, i > 0 && rs[i - 1].author === r.author && r.sent - rs[i - 1].sent < 5 * 60e3, p)));
    const b = h('div', { class: 'mbody' }, list);
    requestAnimationFrame(() => { b.scrollTop = end || mine ? b.scrollHeight : was; });
    return b;
  }

  /* notebook: cards, then a reader */
  /* new posts redraw these: what you're typing and how far down you are stay */
  const listAt = {};
  const place = (body, k) => { const at = listAt[k] || 0; requestAnimationFrame(() => { body.scrollTop = at; body.addEventListener('scroll', () => { if (body.isConnected) listAt[k] = body.scrollTop; }); }); };
  /* one post opened, with its comments. drawn again when either changes, unless you're writing the note itself */
  let reader = null;
  function openPost(k, p, back, inner) {
    markThreadRead(k, p);
    const body = h('div', { class: 'mbody' }), sigOf = p => JSON.stringify([p.content, p.meta, p.reacts, p.replies.map(r => [r.key, r.content, r.reacts, r.edited]), outFor(k, p.key).map(o => [o.key, o.err])]);
    let sig = null, n = 0;
    const draw = p => {
      const s = sigOf(p); if (s === sig) return; const was = body.scrollTop, rs = [...p.replies, ...outFor(k, p.key)], mine = sig && rs.length > n && rs[rs.length - 1].author === our(); sig = s; n = rs.length;
      const run = p.author === our() || canRun(groupOf(k));
      clear(body, h('div', { class: 'row mrd' }, h('button', { class: 'btn', onclick: drawMain }, back), h('span', { class: 'grow' }),
        h('button', { class: 'btn', title: 'React', onclick: e => emojiPick(e.currentTarget, em => react(k, p, em).catch(() => toast('Not added', 'bad'))) }, '☺'),
        kindOf(k) === 'diary' && canEdit(k, p) ? h('button', { class: 'btn', onclick: () => writeNote(k, p) }, icon('file'), 'Edit') : null,
        run ? h('button', { class: 'btn', title: 'Delete', onclick: async () => { if (await confirmAct(p.author === our() ? 'Delete this post?' : `Delete this post from ${nick(p.author)} for everyone?`)) try { await delPost(k, p); drawMain(); } catch { toast('Not deleted', 'bad'); } } }, icon('x')) : null),
        inner(p), reactsEl(k, p) && h('div', { class: 'mrdr' }, reactsEl(k, p)),
        h('div', { class: 'mday' }, h('span', null, rs.length ? plural(rs.length, 'comment') : 'No comments yet')), h('div', { class: 'mlist' }, rs.map(r => msgEl(k, r, false, p))));
      body.scrollTop = mine ? body.scrollHeight : was;
    };
    draw(p); clear($('.mcol', main), body, composerFor(k, p)); reader = { k, key: p.key, body, draw };
  }
  function notebook(body, k, c) {
    const ps = sorted(c).reverse();
    const top = h('div', { class: 'row', style: { padding: '10px 14px 0' } }, h('span', { class: 'grow dim' }, plural(ps.length, 'note') + (c.older ? '+' : '')), h('button', { class: 'btn pri', onclick: () => writeNote(k) }, icon('plus'), 'New note'));
    body.append(top, h('div', { class: 'nbl' }, ps.map(p => {
      const m = p.meta || {};
      return h('div', { class: 'nbc', onclick: () => readNote(k, p) },
        m.image && /^https?:/.test(m.image) ? h('div', { class: 'nbimg', style: { backgroundImage: `url("${m.image.replace(/"/g, '%22')}")` } }) : null,
        h('div', { class: 'pad' }, h('div', { class: 'nbt' }, m.title || 'Untitled'), h('div', { class: 'dim nbx' }, plain(p.content).slice(0, 220)),
          h('div', { class: 'faint mono', style: { fontSize: '10px', marginTop: '6px' } }, nick(p.author) + ' · ' + new Date(p.sent).toLocaleDateString() + (p.replyCount ? ' · ' + plural(p.replyCount, 'comment') : ''))));
    }), c.older ? h('button', { class: 'btn older', onclick: () => loadConvo(k, true) }, 'Load older') : null));
    if (!ps.length) body.append(h('div', { class: 'empty' }, 'No notes yet'));
    place(body, k);
  }
  function readNote(k, p) {
    openPost(k, p, '‹ Notes', p => { const m = p.meta || {}; return h('article', { class: 'note-read' },
      m.image && /^https?:/.test(m.image) ? h('img', { class: 'nbcover', src: m.image, referrerpolicy: 'no-referrer' }) : null,
      h('h1', null, m.title || 'Untitled'), h('div', { class: 'faint mono' }, nick(p.author) + ' · ' + new Date(p.sent).toLocaleString()),
      story(p.content, { noPreview: true })); });
  }
  function writeNote(k, p) {
    const old = p && toText(p.content), om = (p && p.meta) || {};
    const t = h('input', { class: 'inp', placeholder: 'Title', value: om.title || '' }), img = h('input', { class: 'inp', placeholder: 'Cover image URL (optional)', value: om.image || '' });
    const ta = h('textarea', { class: 'inp', rows: 16, placeholder: 'Write…' }); if (old) ta.value = old.text;
    // kept as you write, until it's posted or cancelled
    const nk = 'note:' + k + (p ? ':' + p.id : ''); let kept = null; try { kept = JSON.parse(localStorage.getItem('vantage-draft:' + nk)); } catch { }
    if (kept) { t.value = kept.t; img.value = kept.i; ta.value = kept.b; }
    [t, img, ta].forEach(x => x.addEventListener('input', () => keepDraft(nk, JSON.stringify({ t: t.value, i: img.value, b: ta.value }))));
    const col = $('.mcol', main); reader = null;
    clear(col, h('div', { class: 'mbody pad', style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, t, img, ta,
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: () => { keepDraft(nk, ''); drawMain(); } }, 'Cancel'), h('span', { class: 'grow' }), h('button', { class: 'btn pri', onclick: async () => {
        if (!t.value.trim()) return toast('Needs a title', 'bad');
        const paras = toStory(ta.value, true), meta = { description: '', cover: '', ...om, title: t.value.trim(), image: img.value.trim() };
        try { if (p) await editPost(k, p, null, [...old.pre, ...paras, ...old.post], meta); else await sendPost(k, paras, meta); keepDraft(nk, ''); drawMain(); } catch { toast('Not posted', 'bad'); }
      } }, p ? 'Save' : 'Publish'))));
    t.focus();
  }

  /* gallery: a grid of images, links and text */
  const galIn = {}; let typed = null; // what had the cursor before a redraw
  function gallery(body, k, c) {
    const ps = sorted(c).reverse();
    const url = galIn[k] || (galIn[k] = h('input', { class: 'inp grow', placeholder: 'Post an image URL, a link, or text' })), typing = typed === url;
    const go = async () => { const v = url.value.trim(); if (!v) return; try { await sendPost(k, toStory(v)); url.value = ''; } catch { toast('Not posted', 'bad'); } };
    url.onkeydown = e => { if (e.key === 'Enter') go(); };
    const pics = async fs => { for (const f of fs) try { await sendPost(k, [(({ block }) => ({ block }))(await putPicture(f, () => { }))]); } catch (e) { toast(e.message, 'bad'); } };
    dropPictures(body, pics);
    add(body, h('div', { class: 'row', style: { padding: '10px 14px 0' } }, url, h('button', { class: 'wb mpic', title: 'Picture', onclick: () => pickPictures(pics) }, icon('image')), h('button', { class: 'btn pri', onclick: go }, 'Post')),
      h('div', { class: 'gal' }, ps.map(p => {
        const img = firstImage(p.content);
        return h('div', { class: 'galc', onclick: () => galOpen(k, p), title: nick(p.author) },
          img ? h('div', { class: 'galimg', style: { backgroundImage: `url("${img.replace(/"/g, '%22')}")` } }) : h('div', { class: 'galtxt' }, plain(p.content).slice(0, 160)),
          p.replyCount ? h('span', { class: 'galn' }, p.replyCount) : null);
      })), c.older ? h('button', { class: 'btn older', onclick: () => loadConvo(k, true) }, 'Load older') : null, ps.length ? null : h('div', { class: 'empty' }, 'Nothing here yet'));
    if (typing) url.focus(); place(body, k);
  }
  function galOpen(k, p) {
    openPost(k, p, '‹ Gallery', p => h('div', { class: 'galview' }, story(p.content), h('div', { class: 'faint mono' }, nick(p.author) + ' · ' + new Date(p.sent).toLocaleString())));
  }

  /* messages that land while you're elsewhere get the "new" line too */
  function away() {
    if (!st.key || !M.unread[st.key] || (here() && !document.hidden) || (st.mark && !st.read)) return false;
    st.mark = M.first[st.key] || null; st.read = false; return !!st.mark;
  }
  /* keep things fresh */
  offs.push(on('grew', () => { if (stick && scroller) scroller.scrollTop = scroller.scrollHeight; }), on('jump', jumpTo));
  offs.push(on('msg', () => { const b = $('.lvl', main); if (b && st.key) clear(b, icon(levelOf(st.key) === 'hush' ? 'belloff' : 'bell')); drawSide(); drawThreads(); drawPeople(); if (frame && (headSig(st.key) !== st.head || away())) drawMain(); if (!st.key && M.ready) drawMain(); seen(); }));
  let lastKey = null;
  const watchKey = () => {
    if (lastKey === st.key) return; lastKey = st.key;
    if (watchKey.off) watchKey.off();
    if (st.key) watchKey.off = on('msg:' + st.key, () => {
      // don't yank a reader or note editor out from under the user
      if ($('.mbody.pad', main)) return;
      if (reader && reader.k === st.key && reader.body.isConnected) { const p = M.convos[st.key].posts.get(reader.key); return p ? reader.draw(p) : drawMain(); }
      away(); drawMain();
      seen();
    });
  };
  w.layers = () => { // what back closes, outermost first
    const out = [];
    if (st.narrow && !solo && pane.classList.contains('in')) out.push(() => pane.classList.remove('in'));
    if (st.key && $('.note-read, .galview, .mbody.pad', main)) out.push(drawMain);
    if (st.thread) out.push(() => { st.thread = null; drawMain(); });
    if (st.narrow && st.over) out.push(togglePeople);
    if (adm) out.push(() => adm.back());
    return out;
  };
  w.onOpts = o => { if (o && o.key && o.key !== st.key) select(o.key, kindOf(o.key) === 'dm'); };
  const ro = new ResizeObserver(() => { const n = pane.clientWidth < 640; if (n !== st.narrow) { st.narrow = n; pane.classList.toggle('narrow', n); } pane.classList.toggle('snug', !n && main.clientWidth < 660); hold(); if (ppl.hidden === pplOn()) drawPeople(); });
  ro.observe(pane);
  const vis = () => { if (!document.hidden && st.key && (w.widget || WM.focus === w)) seen(); };
  root.addEventListener('pointerdown', () => requestAnimationFrame(seen)); // coming back to this window
  document.addEventListener('visibilitychange', vis);

  drawSide(); drawMain();
  msgLoad().then(() => { if (st.key) select(st.key, kindOf(st.key) === 'dm'); });
  return () => {
    clearTimeout(again); offs.forEach(f => f()); if (watchKey.off) watchKey.off(); ro.disconnect();
    document.removeEventListener('visibilitychange', vis);
    if (adm) adm.close();
    if (held) shows(held, false, w.widget);
  };
};
const draftOf = k => { try { return localStorage.getItem('vantage-draft:' + k) || ''; } catch { return ''; } };
function keepDraft(k, t) { try { t ? localStorage.setItem('vantage-draft:' + k, t) : localStorage.removeItem('vantage-draft:' + k); } catch { } }
const plural = (n, a, b = a + 's') => n + ' ' + (n === 1 ? a : b);
const isShip = s => new RegExp('^(?:' + SHIPRX + ')$').test(s);
const fmtT = ms => new Date(ms).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: !S.L.prefs.h24 });
const reactGlyph = e => /^:[a-z0-9_+-]+:$/i.test(e) ? h('span', { class: 'mono' }, e) : e;
function firstImage(content) {
  for (const v of content || []) {
    if (v.block && v.block.image) return v.block.image.src;
    if (v.block && v.block.link && v.block.link.meta && v.block.link.meta.previewImageUrl) return v.block.link.meta.previewImageUrl;
    if (v.inline) { const m = JSON.stringify(v.inline).match(URLRX); const u = m && m.find(x => IMG.test(x)); if (u) return u; }
  }
  return null;
}
function joinCard(k) {
  const f = groupOf(k) || (k === VCHAT.nest ? VCHAT.group : null), c = M.convos[k], g = M.groups[f];
  return h('div', { class: 'mjoin' }, h('b', null, convoTitle(k)),
    h('p', null, !f ? 'You’re not in this channel’s group.' : g ? 'A channel in ' + ((g.meta && g.meta.title) || f) + ' you haven’t joined.' : k === VCHAT.nest ? 'Vantage’s channel, in ~nosfyl ops, a public Tlon group.' : 'A channel in ' + f + '.'),
    f ? h('button', { class: 'btn pri', disabled: !!c.joining, onclick: () => joinChan(k, f) }, c.joining ? 'Joining…' : 'Join') : null, c.why ? h('p', { class: 'faint' }, c.why) : null);
}
/* into the group if need be, then the channel. its host has to hear we're in the group first, so ask again */
async function joinChan(k, f) {
  const c = M.convos[k]; if (c.joining) return;
  c.joining = true; c.why = ''; emit('msg:' + k);
  if (!M.groups[f]) await CH.poke('groups', 'group-join', { flag: f, 'join-all': true }).catch(() => { });
  for (let i = 0; i < 36 && c.out; i++) {
    if (i % 5 === 1) chanPoke(k, { join: f }).catch(() => { });
    await new Promise(r => setTimeout(r, 800));
    try { await scry('channels', postsPath(k, 'newest', null, 1)[1]); c.out = false; } catch { }
  }
  c.joining = false;
  if (c.out) c.why = 'No answer yet. Try again in a bit.'; else {
    // a load already under way may have asked before we were in
    for (let i = 0; i < 6; i++) { await msgLoad().catch(() => { }); if (groupOf(k)) break; await new Promise(r => setTimeout(r, 700)); }
    await loadConvo(k);
  }
  emit('msg:' + k);
}
async function joinGroup(f) {
  f = f.trim().replace(/^.*\/groups\//, '');
  if (!/^~[a-z-]+\/[a-z0-9-]+$/.test(f)) return toast('Group IDs look like ~host/name', 'bad');
  if (M.groups[f]) { const n = Object.keys(M.groups[f].channels || {})[0]; return n && openConvo(n); }
  try { await CH.poke('groups', 'group-join', { flag: f, 'join-all': true }); toast('Joining ' + f, 'ok'); } catch { return toast('Could not join', 'bad'); }
  for (let i = 0; i < 20; i++) { // open it once it's here
    await new Promise(r => setTimeout(r, i < 5 ? 1000 : 3000)); await msgLoad().catch(() => { });
    const n = M.groups[f] && Object.keys(M.groups[f].channels || {}).find(n => kindOf(n) === 'chat'); if (n) return openConvo(n);
  }
  if (!M.groups[f]) toast('No answer from ' + hostOf(f) + ' yet: it’ll show up here if it lets you in');
}
function createGroup() {
  const t = h('input', { class: 'inp', placeholder: 'Title' }), slug = h('input', { class: 'inp', placeholder: 'id (letters, numbers, dashes)' });
  t.addEventListener('input', () => { slug.value = t.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30); });
  const el = h('div', { class: 'pop', style: { width: '340px' } }, h('div', { class: 'pad', style: { display: 'grid', gap: '8px' } },
    h('div', { class: 'lbl' }, 'New group (secret, with a chat channel)'), t, slug,
    h('div', { class: 'row' }, h('span', { class: 'grow' }), h('button', { class: 'btn pri', onclick: async () => {
      const name = slug.value.trim(); if (!/^[a-z][a-z0-9-]*$/.test(name) || !t.value.trim()) return toast('Needs a title and an id starting with a letter', 'bad');
      closePop();
      const me = our(), meta = x => ({ title: x, description: '', image: '', cover: '' });
      try {
        const r = await fetch('/spider/groups/group-create-thread/group-create-1/group-ui-2.json', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ groupId: `${me}/${name}`, meta: meta(t.value.trim()), guestList: [], channels: [{ channelId: `chat/${me}/${name}-chat`, meta: meta('General') }] }) });
        if (!r.ok) throw 0;
        await msgLoad(); openConvo(`chat/${me}/${name}-chat`);
      } catch { toast('Could not create the group', 'bad'); }
    } }, 'Create'))));
  openPop(el, innerWidth / 2 - 170, 120); t.focus();
}

/* keep unread counts for the taskbar even when the window is closed */
setTimeout(() => { if (typeof S !== 'undefined' && S.L) msgLoad().catch(() => { }); }, 2500);
/* what the stream may have missed: everything after a reconnect, else what's on screen
   and what's unread, on coming back and now and then, in the background too */
const catchUp = () => { if (!M.ready) return; msgActivity(); headsSoon(); msgPins(); for (const k of M.open) loadConvo(k, false, true); };
on('resync', () => { if (!M.ready) return; msgLoad().catch(() => { }); for (const k of M.open) loadConvo(k, false, true); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) catchUp(); });
setInterval(catchUp, 60e3);
