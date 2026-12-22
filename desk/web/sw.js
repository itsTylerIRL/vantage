/* vantage's service worker: it only shows notifications. the push that wakes it is empty;
   what happened is read from the ship, with the browser's own login */
'use strict';
const API = '/apps/vantage/api';
const kv = (() => {
  const db = new Promise((ok, no) => { const r = indexedDB.open('vantage', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const run = (mode, f) => db.then(d => new Promise((ok, no) => { const r = f(d.transaction('kv', mode).objectStore('kv')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  return { get: k => run('readonly', s => s.get(k)), put: (k, v) => run('readwrite', s => s.put(v, k)) };
})();
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

function text(story) {
  const t = [], walk = xs => { for (const x of xs || []) { if (typeof x === 'string') t.push(x); else if (x.ship) t.push(name(x.ship)); else if (x.link) t.push(x.link.content || x.link.href); else if (x['inline-code']) t.push(x['inline-code']); else for (const k of ['bold', 'italics', 'strike', 'blockquote']) if (x[k]) walk(x[k]); } };
  for (const v of story || []) { if (v.inline) walk(v.inline); else if (v.block) t.push(v.block.image ? '[image]' : v.block.link ? '[link]' : ''); }
  return t.join(' ').replace(/\s+/g, ' ').trim().slice(0, 300);
}
let NAMES = {};
const name = k => NAMES[k] || (k || '').replace(/^(~[a-z]{6})-.*-([a-z]{6})$/, '$1_$2');
const who = w => typeof w === 'string' ? w : w && (w.ship || w.club) || '';
/* one alert from the ship → { tag, title, body, open } or null */
function read(a) {
  if (a.from === 'hark') {
    const y = a.what['add-yarn'].yarn;
    return { tag: 'hark:' + y.id, title: name('%' + ((y.rope && y.rope.desk) || 'urbit')), body: (y.con || []).map(c => typeof c === 'string' ? c : c.ship ? name(c.ship) : c.emph || '').join(''), open: { yarn: y } };
  }
  const ev = a.what.event || {}, kind = Object.keys(ev).find(k => k !== 'notified'), e = ev[kind];
  if (e === undefined) return null;
  const by = name(who(e.author) || String((e.key && e.key.id) || '').split('/')[0]);
  if (kind === 'dm-invite') { const k = who(e); return { tag: k, title: name(k), body: 'wants to message you', open: { key: k, list: true } }; }
  if (/react$/.test(kind)) { const k = e.whom ? who(e.whom) : e.channel; return { tag: k + ':react', title: name(k), body: by + ' reacted ' + (typeof e.react === 'string' ? e.react : ''), open: { key: k } }; }
  if (/^group-/.test(kind)) return { tag: kind + e.group, title: name(e.group), body: name(e.ship) + ({ 'group-invite': ' invited you', 'group-ask': ' asks to join', 'group-join': ' joined', 'group-kick': ' left' }[kind] || ''), open: { list: true } };
  const k = e.whom ? who(e.whom) : e.channel;
  if (!k) return null;
  const one = k.startsWith('~'), body = text(e.content) || (/^flag/.test(kind) ? 'A post was reported' : 'New message');
  return { tag: k, title: one ? by : name(k), body: one ? body : by + ': ' + body, open: { key: k } };
}
async function show() {
  const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const reading = wins.some(c => c.focused && new URL(c.url).pathname.startsWith('/apps/vantage'));
  let list = [];
  try {
    const [r, names, seen] = await Promise.all([fetch(API + '/alerts', { credentials: 'include' }), kv.get('names'), kv.get('seen')]);
    NAMES = names || {};
    if (r.ok && !r.redirected) {
      const all = await r.json(), last = seen || Date.now() - 120e3;
      list = all.filter(a => a.at > last);
      if (all.length) await kv.put('seen', Math.max(last, all[0].at));
    }
  } catch { }
  // Safari takes the permission away from a push that shows nothing; the others allow it while you're looking
  if (reading && /Chrome|Firefox/.test(navigator.userAgent)) return;
  const by = new Map();
  for (const a of list) { let n = null; try { n = read(a); } catch { } if (n) { if (by.has(n.tag)) by.get(n.tag).more++; else by.set(n.tag, { ...n, more: 0 }); } }
  const out = [...by.values()].slice(0, 4);
  if (!out.length) out.push({ tag: 'vantage', title: 'Vantage', body: 'Something new on your ship', open: {}, more: 0 });
  await Promise.all(out.map(n => self.registration.showNotification(n.title, { body: n.body + (n.more ? `  (+${n.more})` : ''), tag: n.tag, renotify: true, icon: '/apps/vantage/icon-192.png', data: n.open })));
}
self.addEventListener('push', e => e.waitUntil(show()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const open = e.notification.data || {};
  e.waitUntil((async () => {
    const w = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(c => new URL(c.url).pathname.startsWith('/apps/vantage/'));
    if (w) { await w.focus().catch(() => { }); w.postMessage({ vantage: 'open', ...open }); }
    else { await kv.put('open', { ...open, at: Date.now() }); await self.clients.openWindow('/apps/vantage/'); }
  })());
});
