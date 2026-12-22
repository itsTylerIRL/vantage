/* Messages: DMs, group DMs and group channels (chat, notebook, gallery) on
   Tlon's agents (%chat, %channels, %activity, %groups, %contacts). Everything
   goes through the agents' own JSON scries and pokes, so it stays in sync
   with the Tlon apps. Loaded after app.js, whose helpers it uses. */
'use strict';

SYS.messages = { title: 'Messages', icon: 'msg', w: 1100, h: 700 };

const M = {
  ready: false, loading: null,
  groups: {},      // flag -> group (meta, channels, sections, section-order)
  dms: [], clubs: {}, dmInvites: [], groupInvites: {},
  heads: {},       // convo key -> { recency, latest }
  unread: {},      // convo key -> count (from %activity)
  loud: {},        // the same, only what its alert setting lets through
  vol: {},         // source -> alert settings, shared with the Tlon apps
  contacts: {},    // ~ship -> { nickname, avatar }
  convos: {},      // convo key -> { posts: Map(id -> post), older, loaded }
  open: new Set(), // keys open in a window: kept fresh, marked read
};
const QUICK = ['👍', '❤️', '😂', '🔥', '👀', '🎉', '🙏', '😮'];
const our = () => S.vitals && S.vitals.ship;

/* ---------- keys ----------
   channel: its nest (chat/~host/name, diary/..., heap/...)
   dm: ~ship · group dm: club id (0v...) */
const kindOf = k => k.startsWith('chat/') ? 'chat' : k.startsWith('diary/') ? 'diary' : k.startsWith('heap/') ? 'heap' : k.startsWith('~') ? 'dm' : 'club';
const isChan = k => /^(chat|diary|heap)\//.test(k);
const KICON = { chat: '#', diary: '≡', heap: '▦', dm: '@', club: '⁂' };

/* @ud with dots, and @da from unix ms: how %chat names a new message */
const dots = n => { const s = n.toString(); let o = ''; for (let i = s.length; i > 0; i -= 3) o = s.slice(Math.max(0, i - 3), i) + (o ? '.' + o : ''); return o; };
const DA_UNIX = 170141184475152167957503069145530368000n;
const daOf = ms => dots(DA_UNIX + (BigInt(ms) * (1n << 64n)) / 1000n);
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
  return (c && c.meta && c.meta.title) || k.split('/').pop();
}
function avatar(ship, cls = '') {
  const c = M.contacts[ship], el = h('span', { class: 'mav ' + cls, title: ship });
  if (c && c.avatar && /^https:\/\//.test(c.avatar)) el.style.backgroundImage = `url("${c.avatar.replace(/"/g, '%22')}")`;
  else { el.textContent = ship.replace(/^~/, '').slice(0, 1).toUpperCase(); el.style.background = shipColor(ship); }
  return el;
}
function shipColor(s) { let x = 0; for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return `hsl(${x % 360} 35% 28%)`; }

/* ---------- loading ---------- */
async function msgLoad() {
  if (M.loading) return M.loading;
  M.loading = (async () => {
    const [groups, dms, clubs, heads, inv] = await Promise.all([
      scry('groups', '/v3/groups').catch(() => ({})),
      scry('chat', '/dm').catch(() => []),
      scry('chat', '/clubs').catch(() => ({})),
      scry('groups-ui', '/v4/heads').catch(() => ({})),
      scry('chat', '/dm/invited').catch(() => []),
    ]);
    M.groups = groups || {}; M.dms = dms || []; M.clubs = clubs || {}; M.dmInvites = inv || [];
    M.heads = {};
    for (const x of (heads && heads.channels) || []) M.heads[x.nest] = x;
    for (const x of (heads && heads.dms) || []) M.heads[typeof x.whom === 'string' ? x.whom : x.whom.ship || x.whom.club] = x;
    await Promise.all([msgActivity(), msgContacts(), msgForeigns(), msgVolumes()]);
    M.ready = true; emit('msg');
  })().finally(() => { M.loading = null; });
  return M.loading;
}
async function msgActivity() {
  try {
    const a = await scry('activity', '/v4/activity');
    const u = {}, at = {}, loud = {};
    for (const [src, s] of Object.entries(a || {})) {
      const n = s.count || 0;
      if (src.startsWith('ship/')) u[src.slice(5)] = n;
      else if (src.startsWith('club/')) u[src.slice(5)] = n;
      else if (src.startsWith('channel/')) u[src.slice(8)] = n;
      const k = src.replace(/^[a-z]+\//, ''), l = s['notify-count'] === undefined ? n : s['notify-count'];
      if (n && l && /^(ship|club|channel)\//.test(src)) { at[k] = s.recency || 0; loud[k] = l; }
    }
    const prev = M.loud, first = !M.seenActivity;
    M.unread = u; M.loud = loud; M.seenActivity = true;
    const last = toldAt(), direct = k => kindOf(k) === 'dm' || kindOf(k) === 'club';
    let grew = first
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
async function msgContacts() {
  try {
    const b = await scry('contacts', '/v1/book');
    const val = f => f == null ? null : typeof f === 'string' ? f : f.value != null ? f.value : null;
    for (const [ship, e] of Object.entries(b || {})) {
      const c = Array.isArray(e) ? (e[1] && Object.keys(e[1]).length ? e[1] : e[0]) : e;
      if (c) M.contacts[ship] = { nickname: val(c.nickname), avatar: val(c.avatar) };
    }
  } catch { }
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
function levelMenu(k, x, y) {
  const own = ownLevel(k), dm = !k.startsWith('group:') && !isChan(k), now = levelOf(k);
  menu(x, y, [{ head: 'Alerts' }, ...(dm ? [['medium', 'On'], ['hush', 'Off']] : Object.entries(LEVELS)).map(([l, t]) => ({ label: t, icon: (dm ? (now === 'hush') === (l === 'hush') : own === l) ? 'check' : null, on: () => setLevel(k, dm && l === 'medium' ? null : l) })),
    dm ? null : '-', dm ? null : { label: 'Same as ' + (k.startsWith('group:') ? 'other groups' : 'the group'), icon: own ? null : 'check', on: () => setLevel(k, null) }]);
}
async function msgForeigns() {
  try { M.groupInvites = await scry('groups', '/v1/foreigns') || {}; } catch { M.groupInvites = {}; }
}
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
  const reading = k => M.open.has(k) && document.hasFocus() && !document.hidden;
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
    const go = () => M.dmInvites.includes(k) ? openSys('messages') : openConvo(k); // an invite is answered from the list
    const body = post ? (kindOf(k) === 'dm' ? '' : who + ': ') + plain(post.content).slice(0, 140) : M.dmInvites.includes(k) ? 'wants to message you' : 'New messages';
    richToast('sys:messages', [h('b', null, title), ' ', body], go, null, 7000);
    sysNote(title, body, 'msg:' + k, null, go);
  }
}
const msgUnreadTotal = () => Object.entries(M.loud).reduce((a, [k, n]) => a + (isConvo(k) ? n : 0), 0);
const isConvo = k => isChan(k) ? !!groupOf(k) : kindOf(k) === 'dm' ? M.dms.includes(k) || M.dmInvites.includes(k) : !!M.clubs[k];

/* a post from either agent, in one shape */
function norm(raw, key) {
  if (!raw || !raw.essay && !raw['reply-essay']) return null;
  const e = raw.essay || raw['reply-essay'], sl = raw.seal || {};
  const author = typeof e.author === 'string' ? e.author : e.author && e.author.ship;
  const p = {
    key, sort: unDot(sl.time || key), id: sl.id && sl.id.includes('/') ? sl.id : key,
    author, sent: e.sent, content: e.content || [], kind: e.kind, meta: e.meta || null, blob: e.blob,
    reacts: sl.reacts || {}, replyCount: (sl.meta && sl.meta.replyCount) || 0, lastRepliers: (sl.meta && sl.meta.lastRepliers) || [],
    replies: [],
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
async function loadConvo(k, older) {
  const c = M.convos[k] = M.convos[k] || { posts: new Map(), older: null, loaded: false };
  if (older && !c.older) return false;
  const [app, path] = postsPath(k, older ? 'older' : 'newest', c.older);
  let r; try { r = await scry(app, path); } catch { c.loaded = true; emit('msg:' + k); return false; }
  const items = r.posts || r.writs || {};
  for (const [id, raw] of Object.entries(items)) {
    const p = norm(raw, id);
    if (p) c.posts.set(id, p); else c.posts.delete(id); // tombstones and deletions
  }
  if (!older) {
    // a fresh newest page: drop anything newer-than-oldest that's gone (deleted)
    const ks = Object.keys(items).map(unDot); const lo = ks.length ? ks.reduce((a, b) => a < b ? a : b) : null;
    if (lo != null) for (const [id, p] of c.posts) if (p.sort >= lo && !(id in items)) c.posts.delete(id);
  }
  if (!older || r.older) c.older = older ? r.older : (c.older && c.loaded ? c.older : r.older);
  if (older && !r.older) c.older = null;
  c.loaded = true;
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
async function sendPost(k, content, meta) {
  const me = our(), sent = Date.now();
  if (isChan(k)) {
    const kind = '/' + kindOf(k);
    await chanPoke(k, { post: { add: { content, sent, kind, author: me, blob: null, meta: meta || null } } });
  } else {
    await chatPoke(k, `${me}/${daOf(sent)}`, { add: { essay: { content, sent, kind: '/chat', author: me, meta: null, blob: null }, time: null } });
  }
  refreshSoon(k);
}
async function sendReply(k, parent, content) {
  const me = our(), sent = Date.now();
  if (isChan(k)) await chanPoke(k, { post: { reply: { id: parent.id, action: { add: { content, author: me, sent, blob: null } } } } });
  else await chatPoke(k, parent.id, { reply: { id: `${me}/${daOf(sent)}`, meta: null, delta: { add: { 'reply-essay': { content, author: me, sent, blob: null }, time: null } } } });
  refreshSoon(k);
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
const lastRead = {};
async function markConvoRead(k) {
  if (!M.unread[k] || Date.now() - (lastRead[k] || 0) < 3000) return;
  lastRead[k] = Date.now();
  M.unread[k] = 0; delete M.loud[k]; emit('msg'); renderTasks();
  try { await CH.poke('activity', 'activity-action-2', { read: { source: sourceOf(k), action: { all: { time: null, deep: false } } } }); }
  catch { try { await CH.poke('activity', 'activity-action-1', { read: { source: sourceOf(k), action: { all: { time: null, deep: false } } } }); } catch { } }
}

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
CH.watch('activity', '/v4', activitySoon); // new events come only here; /v4/unreads carries just reads
CH.watch('groups', '/v3/groups', listsSoon);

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
    else if (x.ship) out.push(h('span', { class: 'mention', title: x.ship, onclick: e => { e.stopPropagation(); openConvo(x.ship); } }, nick(x.ship)));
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
      else if (b.cite) el.append(h('div', { class: 'cite faint' }, '↪ ', citeText(b.cite)));
    }
  }
  if (!opts.noPreview) for (const u of imgs.slice(0, 4)) el.append(mimg(u));
  return el;
}
function citeText(c) { return c.chan ? 'post in ' + c.chan.nest.split('/').pop() : c.group ? 'group ' + c.group : c.desk ? 'app ' + c.desk.flag : 'reference'; }
function listing(l) {
  if (l.item) return h('li', null, inlines(l.item));
  const L = h(l.list.type === 'ordered' ? 'ol' : 'ul');
  for (const x of l.list.items || []) L.append(listing(x));
  return L;
}
function mimg(src, alt) {
  if (!/^https?:\/\//.test(src || '')) return h('span');
  return h('a', { href: src, target: '_blank', rel: 'noopener noreferrer', class: 'mimg' }, h('img', { src, alt: alt || '', loading: 'lazy', referrerpolicy: 'no-referrer' }));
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
function toStory(text) {
  text = text.replace(/\s+$/, '');
  if (/^https?:\/\/\S+$/.test(text) && IMG.test(text)) return [{ block: { image: { src: text, height: 0, width: 0, alt: '' } } }];
  const lines = text.split('\n'), inl = [];
  lines.forEach((ln, i) => {
    if (i) inl.push({ break: null });
    const rx = /(`[^`]+`)|(https?:\/\/[^\s]+)|(~[a-z]{3,}(?:-[a-z]{3,})*(?:--[a-z-]+)?)/g;
    let at = 0;
    for (const m of ln.matchAll(rx)) {
      if (m.index > at) inl.push(ln.slice(at, m.index));
      if (m[1]) inl.push({ 'inline-code': m[1].slice(1, -1) });
      else if (m[2]) inl.push({ link: { href: m[2], content: m[2] } });
      else inl.push({ ship: m[3] });
      at = m.index + m[0].length;
    }
    if (at < ln.length) inl.push(ln.slice(at));
  });
  return [{ inline: inl }];
}

/* ---------- the window ---------- */
function openConvo(k) {
  const w = openSys('messages', { key: k });
  return w;
}
VIEWS.messages = (root, w) => {
  const st = { key: (w.opts && w.opts.key) || null, thread: null, q: '', collapsed: new Set(JSON.parse(localStorage.getItem('vantage-msg-collapsed') || '[]')), narrow: false };
  const side = h('div', { class: 'msg-side' });
  const main = h('div', { class: 'msg-main' });
  const pane = h('div', { class: 'msg', }, side, main);
  root.append(pane);
  const offs = [];

  /* sidebar */
  const filt = h('input', { class: 'inp', placeholder: 'Filter', spellcheck: 'false', oninput: () => { st.q = filt.value.trim().toLowerCase(); drawSide(); } });
  const sideHead = h('div', { class: 'msh' }, filt,
    h('button', { class: 'wb', title: 'New message', onclick: e => newMenu(e.currentTarget) }, icon('plus')));
  const sideList = h('div', { class: 'msl' });
  add(side, sideHead, sideList);
  const preview = k => { const x = M.heads[k]; if (!x || !x.latest) return ''; const p = norm(x.latest, ''); return p ? (p.author === our() ? 'You: ' : '') + plain(p.content) : ''; };
  const row = (k, label) => {
    const u = M.unread[k] || 0, kd = kindOf(k);
    return h('div', { class: 'mrow' + (st.key === k ? ' on' : '') + (u ? ' un' : ''), onclick: () => select(k), title: k, oncontextmenu: e => { e.preventDefault(); levelMenu(k, e.clientX, e.clientY); } },
      kd === 'dm' ? avatar(k, 'sm') : h('span', { class: 'kic' }, KICON[kd]),
      h('div', { class: 'grow mt' }, h('div', { class: 'ml' }, label || convoTitle(k)), kd === 'dm' || kd === 'club' || kd === 'chat' ? h('div', { class: 'mp' }, preview(k)) : null),
      levelOf(k) === 'hush' ? icon('belloff', 'mq') : null,
      u ? h('span', { class: 'mcount' + (M.loud[k] ? '' : ' q') }, u > 99 ? '99+' : u) : null);
  };
  const match = (k, extra = '') => !st.q || (convoTitle(k) + ' ' + k + ' ' + extra).toLowerCase().includes(st.q);
  const rec = k => (M.heads[k] && M.heads[k].recency) || 0;
  let sideSig = null;
  function drawSide() {
    if (!M.ready) return clear(sideList, h('div', { class: 'empty' }, 'Loading'));
    const out = [];
    // invites first
    const inv = M.dmInvites.filter(s => match(s));
    const ginv = Object.entries(M.groupInvites || {}).filter(([f, x]) => x && (x.invites || []).length && !M.groups[f]);
    if (inv.length || ginv.length) {
      out.push(h('div', { class: 'msec lbl' }, 'Invites'));
      for (const s of inv) out.push(h('div', { class: 'mrow inv' }, avatar(s, 'sm'), h('div', { class: 'grow ml' }, nick(s), h('span', { class: 'faint' }, ' wants to DM')),
        h('button', { class: 'btn', onclick: async () => { await CH.poke('chat', 'chat-dm-rsvp', { ship: s, ok: true }).catch(() => toast('Failed', 'bad')); setTimeout(msgLoad, 800); } }, 'Accept'),
        h('button', { class: 'btn', onclick: async () => { await CH.poke('chat', 'chat-dm-rsvp', { ship: s, ok: false }).catch(() => { }); setTimeout(msgLoad, 800); } }, icon('x'))));
      for (const [f, x] of ginv) {
        const meta = (x.preview && x.preview.meta) || {};
        out.push(h('div', { class: 'mrow inv' }, h('span', { class: 'kic' }, '◆'), h('div', { class: 'grow ml' }, meta.title || f, h('div', { class: 'mp' }, 'group invite')),
          h('button', { class: 'btn', onclick: () => joinGroup(f) }, 'Join'),
          h('button', { class: 'btn', onclick: async () => { await CH.poke('groups', 'invite-decline', f).catch(() => { }); setTimeout(msgLoad, 800); } }, icon('x'))));
      }
    }
    // direct
    const direct = [...M.dms, ...Object.keys(M.clubs)].filter(k => match(k)).sort((a, b) => rec(b) - rec(a));
    out.push(secHead('dm', 'Direct', direct.reduce((a, k) => a + (M.unread[k] || 0), 0)));
    if (!st.collapsed.has('dm')) direct.forEach(k => out.push(row(k)));
    // groups, most recent first
    const gs = Object.entries(M.groups).sort((a, b) => grec(b[1]) - grec(a[1]));
    for (const [f, g] of gs) {
      const order = (g['section-order'] || []).flatMap(s => (g.sections && g.sections[s] && g.sections[s].order) || []);
      const chans = [...new Set([...order, ...Object.keys(g.channels || {})])].filter(n => g.channels[n] && (match(n, (g.meta && g.meta.title) || '')));
      if (!chans.length) continue;
      const un = chans.reduce((a, n) => a + (M.unread[n] || 0), 0);
      out.push(secHead(f, (g.meta && g.meta.title) || f, un, g));
      if (!st.collapsed.has(f) || st.q) chans.forEach(n => out.push(row(n)));
    }
    if (out.length <= 1 && !direct.length) out.push(h('div', { class: 'empty' }, st.q ? 'No matches' : 'No conversations yet'));
    // facts come in all the time: leave the list alone unless it really changed
    const sig = out.map(e => e.outerHTML).join('');
    if (sig === sideSig) return;
    sideSig = sig;
    const at = sideList.scrollTop;
    clear(sideList, out); sideList.scrollTop = at;
  }
  const grec = g => Math.max(0, ...Object.keys(g.channels || {}).map(rec));
  function secHead(id, title, un, g) {
    const col = st.collapsed.has(id);
    return h('div', { class: 'msec', onclick: () => { col ? st.collapsed.delete(id) : st.collapsed.add(id); localStorage.setItem('vantage-msg-collapsed', JSON.stringify([...st.collapsed])); drawSide(); },
      oncontextmenu: g ? e => { e.preventDefault(); groupMenu(id, g, e.clientX, e.clientY); } : null },
      h('span', { class: 'car' }, col ? '▸' : '▾'),
      g && g.meta && /^https:/.test(g.meta.image || '') ? h('span', { class: 'gimg', style: { backgroundImage: `url("${g.meta.image.replace(/"/g, '%22')}")` } }) : null,
      h('span', { class: 'lbl grow ell' }, title), un ? h('span', { class: 'mcount' }, un) : null);
  }
  function groupMenu(f, g, x, y) {
    menu(x, y, [{ head: (g.meta && g.meta.title) || f },
      { label: 'Mark all read', icon: 'check', on: () => Object.keys(g.channels || {}).forEach(markConvoRead) },
      { label: 'Alerts…', icon: 'bell', on: () => levelMenu('group:' + f, x, y) },
      { label: 'Copy group ID', icon: 'copy', on: () => navigator.clipboard.writeText(f).then(() => toast('Copied', 'ok')) },
      S.byDesk.groups ? { label: 'Open in Tlon', icon: 'pop', on: () => openApp('groups', { url: `/apps/groups/groups/${f}` }) } : null,
      '-', { label: 'Leave group', icon: 'x', danger: true, on: async () => { if (await confirmAct(`Leave ${(g.meta && g.meta.title) || f}?`)) { await CH.poke('groups', 'group-leave', f).catch(() => toast('Failed', 'bad')); setTimeout(msgLoad, 1500); } } }]);
  }
  function newMenu(btn) {
    const r = btn.getBoundingClientRect();
    menu(r.left, r.bottom + 2, [
      { label: 'Direct message', icon: 'msg', on: () => askShip('Message which ship?', s => select(s, true)) },
      { label: 'Group DM', icon: 'users', on: () => askShip('Ships, separated by spaces', async ss => {
        const ships = ss.split(/[\s,]+/).filter(x => /^~[a-z-]+$/.test(x));
        const id = '0v' + [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(32)).join('').slice(0, 13);
        try { await CH.poke('chat', 'chat-club-create', { id, hive: ships }); await msgLoad(); select(id); } catch { toast('Could not create', 'bad'); }
      }, true) },
      '-',
      { label: 'Join a group', icon: 'plus', on: () => askShip('Group ID (~host/name)', f => joinGroup(f), true) },
      { label: 'Create a group', icon: 'layers', on: createGroup },
    ]);
  }
  function askShip(label, go, free) {
    const inp = h('input', { class: 'inp grow', placeholder: free ? '' : '~sampel-palnet', spellcheck: 'false' });
    const el = h('div', { class: 'pop', style: { width: '320px' } }, h('div', { class: 'pad' }, h('div', { class: 'lbl', style: { marginBottom: '6px' } }, label),
      h('div', { class: 'row' }, inp, h('button', { class: 'btn pri', onclick: done }, 'Go'))));
    function done() { const v = inp.value.trim(); if (!v) return; if (!free && !/^~[a-z-]{3,}$/.test(v)) return toast('Not a ship', 'bad'); closePop(); go(v); }
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') done(); });
    const r = sideHead.getBoundingClientRect();
    openPop(el, r.left + 8, r.bottom + 4); inp.focus();
  }

  /* main */
  let drawId = 0, scroller = null, stick = true;
  async function select(k, fresh) {
    if (st.key) M.open.delete(st.key);
    stick = true; scroller = null; // open at the newest
    st.key = k; st.thread = null; w.opts = { key: k };
    M.open.add(k);
    watchKey();
    if (fresh && kindOf(k) === 'dm' && !M.dms.includes(k)) M.dms = [k, ...M.dms]; // shows until the first message makes it real
    pane.classList.add('in'); // narrow: show it right away, loading or not
    drawSide(); drawMain();
    if (!M.convos[k] || !M.convos[k].loaded) await loadConvo(k); else loadConvo(k);
    markConvoRead(k);
  }
  function drawMain() {
    const my = ++drawId;
    const k = st.key;
    if (!k) return clear(main, M.ready ? h('div', { class: 'empty', style: { margin: 'auto' } }, 'Pick a conversation') : busy());
    const kd = kindOf(k), c = M.convos[k];
    const g = isChan(k) && M.groups[groupOf(k)];
    const head = h('div', { class: 'mhead' },
      h('button', { class: 'wb back', title: 'Back', onclick: () => pane.classList.remove('in') }, '‹'),
      kd === 'dm' ? avatar(k) : h('span', { class: 'kic big' }, KICON[kd]),
      h('div', { class: 'grow' }, h('div', { class: 'mtitle' }, convoTitle(k)),
        h('div', { class: 'faint mono', style: { fontSize: '10px' } }, kd === 'dm' ? k : kd === 'club' ? ((M.clubs[k] || {}).team || []).length + ' members' : ((g && g.meta && g.meta.title) || groupOf(k)) + ' · ' + { chat: 'chat', diary: 'notebook', heap: 'gallery' }[kd])),
      h('button', { class: 'wb lvl', title: 'Alerts', onclick: e => { const r = e.currentTarget.getBoundingClientRect(); levelMenu(k, r.left - 120, r.bottom + 2); } }, icon(levelOf(k) === 'hush' ? 'belloff' : 'bell')),
      kd === 'dm' && k !== our() ? h('button', { class: 'wb', title: 'Their apps', onclick: () => openSys('center', { tab: 'get', ship: k }) }, icon('store')) : null,
      h('button', { class: 'wb', title: 'Refresh', onclick: () => loadConvo(k) }, icon('refresh')));
    const body = h('div', { class: 'mbody' });
    const thread = st.thread ? threadPane(k, st.thread) : null;
    clear(main, head, h('div', { class: 'mcols' }, h('div', { class: 'mcol' }, body, kd === 'chat' || kd === 'dm' || kd === 'club' ? composer(k) : null), thread));
    if (!c || !c.loaded) return add(body, busy());
    if (kd === 'diary') return notebook(body, k, c, my);
    if (kd === 'heap') return gallery(body, k, c, my);
    chatList(body, k, c);
  }
  function chatList(body, k, c) {
    const list = h('div', { class: 'mlist' });
    const ps = sorted(c);
    if (c.older) list.append(h('button', { class: 'btn older', onclick: older }, 'Load older'));
    if (!ps.length) list.append(h('div', { class: 'empty' }, 'No messages yet. Say hi.'));
    let prev = null, day = '';
    for (const p of ps) {
      const d = new Date(p.sent).toDateString();
      if (d !== day) { day = d; list.append(h('div', { class: 'mday' }, h('span', null, new Date(p.sent).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: new Date(p.sent).getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined })))); prev = null; }
      const cont = prev && prev.author === p.author && p.sent - prev.sent < 5 * 60e3;
      list.append(msgEl(k, p, cont));
      prev = p;
    }
    const keep = stick, at = scroller ? scroller._at || 0 : 0; // a redraw keeps your place
    body.append(list);
    scroller = body; body._at = at;
    requestAnimationFrame(() => { body.scrollTop = keep ? body.scrollHeight : at; });
    body.addEventListener('scroll', () => {
      if (body !== scroller) return;
      body._at = body.scrollTop;
      stick = body.scrollHeight - body.scrollTop - body.clientHeight < 60;
      if (body.scrollTop < 40 && c.older && !c.busy) older();
    });
    async function older() {
      c.busy = true; const h0 = body.scrollHeight;
      await loadConvo(k, true); c.busy = false;
      requestAnimationFrame(() => { if (scroller) scroller.scrollTop = scroller.scrollHeight - h0; });
    }
  }
  function msgEl(k, p, cont, parent) {
    const me = our();
    const el = h('div', { class: 'm' + (cont ? ' cont' : '') + (p.author === me ? ' mine' : ''),
      onclick: e => { // no hover on touch: tap a message for its actions
        if (!TOUCH.matches || e.target.closest('a, button, .mname, .mention')) return;
        const was = el.classList.contains('act'); $$('.m.act', pane).forEach(x => x.classList.remove('act')); el.classList.toggle('act', !was);
      } },
      cont ? h('span', { class: 'mtime-s', title: new Date(p.sent).toLocaleString() }, fmtT(p.sent)) : avatar(p.author),
      h('div', { class: 'mbd' },
        cont ? null : h('div', { class: 'mwho' }, h('span', { class: 'mname', title: p.author, onclick: () => p.author !== me && select(p.author, true) }, nick(p.author)), h('span', { class: 'mtime', title: new Date(p.sent).toLocaleString() }, fmtT(p.sent))),
        story(p.content),
        reactsEl(k, p, parent),
        !parent && p.replyCount ? h('button', { class: 'mreplies', onclick: () => openThread(p) }, h('span', { class: 'rav' }, p.lastRepliers.slice(0, 3).map(s => avatar(s, 'xs'))), `${p.replyCount} ${p.replyCount === 1 ? 'reply' : 'replies'}`) : null),
      h('div', { class: 'macts' },
        h('button', { class: 'wb', title: 'React', onclick: e => emojiPick(e.currentTarget, em => react(k, p, em, parent)) }, '☺'),
        !parent ? h('button', { class: 'wb', title: 'Reply in thread', onclick: () => openThread(p) }, icon('msg')) : null,
        h('button', { class: 'wb', title: 'More', onclick: e => { const r = e.currentTarget.getBoundingClientRect(); menu(r.left - 140, r.bottom, [
          { label: 'Copy text', icon: 'copy', on: () => navigator.clipboard.writeText(plain(p.content)) },
          p.author !== me ? { label: 'Message ' + nick(p.author), icon: 'msg', on: () => select(p.author, true) } : null,
          p.author === me ? '-' : null,
          p.author === me ? { label: 'Delete', icon: 'x', danger: true, on: async () => { if (await confirmAct('Delete this message?')) delPost(k, p, parent).catch(() => toast('Delete failed', 'bad')); } } : null]); } }, icon('dots'))));
    return el;
  }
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
  function composer(k, parent) {
    const ta = h('textarea', { class: 'mcomp', rows: 1, placeholder: parent ? 'Reply' : 'Message ' + convoTitle(k), spellcheck: 'true' });
    const draftKey = 'vantage-draft:' + k + (parent ? ':' + parent.id : '');
    ta.value = sessionStorage.getItem(draftKey) || '';
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; };
    let sending = false;
    const send = async () => {
      const t = ta.value.trim(); if (!t || sending) return;
      sending = true; ta.disabled = true;
      try {
        if (parent) await sendReply(k, parent, toStory(t)); else await sendPost(k, toStory(t));
        ta.value = ''; sessionStorage.removeItem(draftKey); stick = true;
      } catch { toast('Not sent', 'bad'); }
      sending = false; ta.disabled = false; ta.focus(); grow();
    };
    ta.addEventListener('input', () => { sessionStorage.setItem(draftKey, ta.value); grow(); });
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !TOUCH.matches) { e.preventDefault(); send(); } });
    setTimeout(() => { grow(); if (!parent && !TOUCH.matches && document.activeElement === document.body) ta.focus(); }, 0);
    return h('div', { class: 'mcompw' }, ta, h('button', { class: 'btn pri', onclick: send, title: 'Send (Enter) · newline (Shift+Enter)' }, 'Send'));
  }

  /* threads */
  function openThread(p) { st.thread = p.key; drawMain(); }
  function threadPane(k, pk) {
    const c = M.convos[k], p = c && c.posts.get(pk);
    if (!p) return null;
    const list = h('div', { class: 'mlist' }, msgEl(k, p, false, null), h('div', { class: 'mday' }, h('span', null, `${p.replies.length} ${p.replies.length === 1 ? 'reply' : 'replies'}`)),
      p.replies.map((r, i) => msgEl(k, r, i > 0 && p.replies[i - 1].author === r.author && r.sent - p.replies[i - 1].sent < 5 * 60e3, p)));
    const b = h('div', { class: 'mbody' }, list);
    requestAnimationFrame(() => { b.scrollTop = b.scrollHeight; });
    return h('div', { class: 'mthread' },
      h('div', { class: 'mhead sm' }, h('span', { class: 'lbl grow' }, 'Thread'), h('button', { class: 'wb', onclick: () => { st.thread = null; drawMain(); } }, icon('x'))),
      b, composer(k, p));
  }

  /* notebook: cards, then a reader */
  function notebook(body, k, c) {
    const ps = sorted(c).reverse();
    const top = h('div', { class: 'row', style: { padding: '10px 14px 0' } }, h('span', { class: 'grow dim' }, ps.length + ' notes'), h('button', { class: 'btn pri', onclick: () => writeNote(k) }, icon('plus'), 'New note'));
    body.append(top, h('div', { class: 'nbl' }, ps.map(p => {
      const m = p.meta || {};
      return h('div', { class: 'nbc', onclick: () => readNote(k, p) },
        m.image && /^https?:/.test(m.image) ? h('div', { class: 'nbimg', style: { backgroundImage: `url("${m.image.replace(/"/g, '%22')}")` } }) : null,
        h('div', { class: 'pad' }, h('div', { class: 'nbt' }, m.title || 'Untitled'), h('div', { class: 'dim nbx' }, plain(p.content).slice(0, 220)),
          h('div', { class: 'faint mono', style: { fontSize: '10px', marginTop: '6px' } }, nick(p.author) + ' · ' + new Date(p.sent).toLocaleDateString() + (p.replyCount ? ` · ${p.replyCount} comments` : ''))));
    }), c.older ? h('button', { class: 'btn older', onclick: () => loadConvo(k, true) }, 'Load older') : null));
  }
  function readNote(k, p) {
    const m = p.meta || {};
    const body = h('div', { class: 'mbody' }, h('article', { class: 'note-read' },
      h('button', { class: 'btn', onclick: drawMain }, '‹ Notes'),
      m.image && /^https?:/.test(m.image) ? h('img', { class: 'nbcover', src: m.image, referrerpolicy: 'no-referrer' }) : null,
      h('h1', null, m.title || 'Untitled'), h('div', { class: 'faint mono' }, nick(p.author) + ' · ' + new Date(p.sent).toLocaleString()),
      story(p.content, { noPreview: true }), reactsEl(k, p),
      h('div', { class: 'mday' }, h('span', null, `${p.replies.length} comments`)),
      h('div', { class: 'mlist' }, p.replies.map(r => msgEl(k, r, false, p)))));
    const col = $('.mcol', main); clear(col, body, composer(k, p));
  }
  function writeNote(k) {
    const t = h('input', { class: 'inp', placeholder: 'Title' }), img = h('input', { class: 'inp', placeholder: 'Cover image URL (optional)' });
    const ta = h('textarea', { class: 'inp', rows: 16, placeholder: 'Write…' });
    const col = $('.mcol', main);
    clear(col, h('div', { class: 'mbody pad', style: { display: 'flex', flexDirection: 'column', gap: '8px' } }, t, img, ta,
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: drawMain }, 'Cancel'), h('span', { class: 'grow' }), h('button', { class: 'btn pri', onclick: async () => {
        if (!t.value.trim()) return toast('Needs a title', 'bad');
        const paras = ta.value.split(/\n{2,}/).map(x => toStory(x)[0]);
        try { await sendPost(k, paras, { title: t.value.trim(), image: img.value.trim(), description: '', cover: '' }); drawMain(); } catch { toast('Not posted', 'bad'); }
      } }, 'Publish'))));
    t.focus();
  }

  /* gallery: a grid of images, links and text */
  function gallery(body, k, c) {
    const ps = sorted(c).reverse();
    const url = h('input', { class: 'inp grow', placeholder: 'Post an image URL, a link, or text' });
    const go = async () => { const v = url.value.trim(); if (!v) return; try { await sendPost(k, toStory(v)); url.value = ''; } catch { toast('Not posted', 'bad'); } };
    url.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    add(body, h('div', { class: 'row', style: { padding: '10px 14px 0' } }, url, h('button', { class: 'btn pri', onclick: go }, 'Post')),
      h('div', { class: 'gal' }, ps.map(p => {
        const img = firstImage(p.content);
        return h('div', { class: 'galc', onclick: () => galOpen(k, p), title: nick(p.author) },
          img ? h('div', { class: 'galimg', style: { backgroundImage: `url("${img.replace(/"/g, '%22')}")` } }) : h('div', { class: 'galtxt' }, plain(p.content).slice(0, 160)),
          p.replyCount ? h('span', { class: 'galn' }, p.replyCount) : null);
      })), c.older ? h('button', { class: 'btn older', onclick: () => loadConvo(k, true) }, 'Load older') : null);
  }
  function galOpen(k, p) {
    const col = $('.mcol', main);
    clear(col, h('div', { class: 'mbody' }, h('div', { class: 'pad' }, h('button', { class: 'btn', onclick: drawMain }, '‹ Gallery')),
      h('div', { class: 'galview' }, story(p.content)), h('div', { class: 'pad' }, h('div', { class: 'faint mono' }, nick(p.author) + ' · ' + new Date(p.sent).toLocaleString()), reactsEl(k, p)),
      h('div', { class: 'mday' }, h('span', null, `${p.replies.length} comments`)), h('div', { class: 'mlist' }, p.replies.map(r => msgEl(k, r, false, p)))), composer(k, p));
  }

  /* keep things fresh */
  offs.push(on('msg', () => { const b = $('.lvl', main); if (b && st.key) clear(b, icon(levelOf(st.key) === 'hush' ? 'belloff' : 'bell')); drawSide(); if (!st.key && M.ready) drawMain(); }));
  let lastKey = null;
  const watchKey = () => {
    if (lastKey === st.key) return; lastKey = st.key;
    if (watchKey.off) watchKey.off();
    if (st.key) watchKey.off = on('msg:' + st.key, () => {
      // don't yank a reader or note editor out from under the user
      if ($('.note-read, .galview, .mbody.pad', main)) return;
      const focused = document.activeElement && main.contains(document.activeElement) && document.activeElement.classList.contains('mcomp');
      const val = focused && document.activeElement.value;
      drawMain();
      if (focused) { const ta = $('.mthread .mcomp', main) && st.thread ? $('.mthread .mcomp', main) : $('.mcomp', main); if (ta) { ta.focus(); ta.value = val; } }
      if (WM.focus === w && !document.hidden) markConvoRead(st.key);
    });
  };
  w.layers = () => { // what back closes, outermost first
    const out = [];
    if (st.narrow && pane.classList.contains('in')) out.push(() => pane.classList.remove('in'));
    if (st.key && $('.note-read, .galview, .mbody.pad', main)) out.push(drawMain);
    if (st.thread) out.push(() => { st.thread = null; drawMain(); });
    return out;
  };
  w.onOpts = o => { if (o && o.key && o.key !== st.key) select(o.key, kindOf(o.key) === 'dm'); };
  const ro = new ResizeObserver(() => { const n = pane.clientWidth < 640; if (n !== st.narrow) { st.narrow = n; pane.classList.toggle('narrow', n); } });
  ro.observe(pane);
  const vis = () => { if (!document.hidden && st.key && WM.focus === w) { loadConvo(st.key); markConvoRead(st.key); } };
  document.addEventListener('visibilitychange', vis);

  drawSide(); drawMain();
  msgLoad().then(() => { if (st.key) select(st.key, kindOf(st.key) === 'dm'); });
  return () => {
    offs.forEach(f => f()); if (watchKey.off) watchKey.off(); ro.disconnect();
    document.removeEventListener('visibilitychange', vis);
    if (st.key) M.open.delete(st.key);
  };
};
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
async function joinGroup(f) {
  f = f.trim().replace(/^.*\/groups\//, '');
  if (!/^~[a-z-]+\/[a-z0-9-]+$/.test(f)) return toast('Group IDs look like ~host/name', 'bad');
  try { await CH.poke('groups', 'group-join', { flag: f, 'join-all': true }); toast('Joining ' + f, 'ok'); } catch { toast('Could not join', 'bad'); }
  setTimeout(msgLoad, 3000); setTimeout(msgLoad, 10000);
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
/* the stream can die quietly (sleep, a changed network), so ask as well: after a
   reconnect, on coming back, and now and then, in the background too */
const catchUp = debounce(() => { if (M.ready) msgActivity(); }, 1000);
let wasLive = false;
on('live', () => { if (CH.live && !wasLive) catchUp(); wasLive = CH.live; });
document.addEventListener('visibilitychange', () => { if (!document.hidden) catchUp(); });
setInterval(catchUp, 60e3);
