/* vantage push: alerts on this device when Vantage is closed. the ship pokes the browser
   maker's push service (Google, Apple, Mozilla or Microsoft) with an empty message, which
   wakes sw.js, which asks the ship what happened. each push needs a pass signed with this
   device's key: we sign 90 days of them here, so the ship never needs the key, and sign
   more whenever Vantage is opened. Loaded after app.js. */
'use strict';
const PUSH = (() => {
  const able = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext && !FRAMED;
  const HALF = 43200, N = 180;
  let id = null, reg = null;
  const kv = (() => {
    let db; const open = () => db || (db = new Promise((ok, no) => { const r = indexedDB.open('vantage', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
    const run = (mode, f) => open().then(d => new Promise((ok, no) => { const r = f(d.transaction('kv', mode).objectStore('kv')); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
    return { get: k => run('readonly', s => s.get(k)), put: (k, v) => run('readwrite', s => s.put(v, k)), del: k => run('readwrite', s => s.delete(k)) };
  })();
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  async function passes(key, endpoint) {
    const enc = o => b64(new TextEncoder().encode(JSON.stringify(o))), head = enc({ typ: 'JWT', alg: 'ES256' }), aud = new URL(endpoint).origin, t0 = Math.floor(Date.now() / 1000) - 3600;
    return Promise.all([...Array(N)].map(async (_, i) => {
      const from = t0 + i * HALF, body = head + '.' + enc({ aud, exp: from + 82800, sub: 'https://github.com/itsTylerIRL/vantage' });
      return [from, from + HALF + 600, body + '.' + b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(body)))];
    }));
  }
  const post = (x, act, body) => req(`${API}/push/${x}/${act}`, { method: 'POST', body: body ? JSON.stringify(body) : undefined, headers: { 'content-type': 'application/json' } }).then(r => { if (!r.ok) throw new Error(r.status === 403 ? 'this browser’s push service isn’t supported' : 'http ' + r.status); });
  const worker = async () => { reg = reg || await navigator.serviceWorker.register(BASE + '/sw.js', { scope: BASE + '/' }); await navigator.serviceWorker.ready; return reg; };
  async function hand(me, sub) { await post(me.id, 'on', { to: sub.endpoint, key: b64(me.pub), toks: await passes(me.keys.privateKey, sub.endpoint) }); }
  async function subscribe() {
    const r = await worker(), old = await r.pushManager.getSubscription(); if (old) await old.unsubscribe();
    const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const me = { id: rid() + rid(), keys, pub: await crypto.subtle.exportKey('raw', keys.publicKey) };
    const sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: me.pub });
    await hand(me, sub); await kv.put('me', me); await kv.put('seen', Date.now()); id = me.id;
  }
  async function on() {
    if (await Notification.requestPermission() !== 'granted') throw new Error('blocked by the browser');
    await subscribe();
  }
  async function off() {
    const was = id; id = null; await kv.del('me');
    try { const s = reg && await reg.pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch { }
    if (was) await post(was, 'off').catch(() => { });
  }
  /* on opening: still subscribed at both ends, with passes to spare? */
  async function check() {
    if (!able) return;
    const me = await kv.get('me').catch(() => null);
    navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.vantage === 'open') go(e.data); });
    if (me) try {
      if (Notification.permission !== 'granted') { id = me.id; await worker(); return void await off(); }
      id = me.id;
      const [r, ship] = await Promise.all([worker(), api('/push')]), sub = await r.pushManager.getSubscription(), had = ship[me.id];
      if (!sub || !had) { if (had) await post(me.id, 'off'); await subscribe(); } // either end forgot
      else if (had.til < Date.now() / 1000 + 60 * 86400) await hand(me, sub);
    } catch (e) { console.warn('push', e); }
    const want = await kv.get('open').catch(() => null); // a notification opened us
    if (want) { await kv.del('open'); if (Date.now() - want.at < 60e3) go(want); }
  }
  async function go(o) {
    if (o.yarn) return openYarn(o.yarn);
    if (!o.key && !o.list) return;
    await msgLoad().catch(() => { });
    o.list || !isConvo(o.key) ? openSys('messages') : openConvo(o.key);
  }
  // sw.js names people and channels the way Messages does
  const names = debounce(() => {
    if (!id || !M.ready) return;
    const n = {};
    for (const [s, c] of Object.entries(M.contacts)) if (c.nickname) n[s] = c.nickname;
    for (const k of Object.keys(M.clubs)) n[k] = convoTitle(k);
    for (const [f, g] of Object.entries(M.groups)) { const t = (g.meta && g.meta.title) || f; n[f] = t; for (const c of Object.keys(g.channels || {})) n[c] = `${convoTitle(c)} · ${t}`; }
    for (const d of S.desks) n['%' + d.desk] = (appInfo(d.desk) || {}).title || d.desk;
    kv.put('names', n).catch(() => { });
  }, 3000);
  (subs.msg = subs.msg || new Set()).add(names); // on() is ours here
  return { able, on, off, check, test: () => post(id, 'test'), get id() { return id; }, worker };
})();
/* a notification from the page itself. phones only allow them through the worker */
async function sysNote(title, body, tag, img, go) {
  if (PUSH.id || !S.L.prefs.sysnote || !('Notification' in window) || Notification.permission !== 'granted' || !(document.hidden || !document.hasFocus())) return; // with push on, that shows it
  const o = { body, tag, icon: img || BASE + '/icon-192.png' };
  try { const n = new Notification(title, o); n.onclick = () => { window.focus(); go(); n.close(); }; }
  catch { if (PUSH.able) try { await (await PUSH.worker()).showNotification(title, o); } catch { } }
}
/* the two switches, for the bell and for Settings */
function awayToggles(redraw) {
  const p = S.L.prefs, box = (l, checked, fn, off) => h('label', { class: 'row', title: off || null, style: { cursor: off ? 'default' : 'pointer', opacity: off ? .5 : 1, gap: '6px' } }, h('input', { type: 'checkbox', checked, disabled: !!off, onchange: async e => { e.target.disabled = true; try { await fn(e.target.checked); } catch (x) { toast('Not changed: ' + x.message, 'bad'); } redraw(); } }), l);
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return [
    'Notification' in window ? box('When in the background', p.sysnote && Notification.permission === 'granted', async yes => {
      if (yes && Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') throw new Error('blocked by the browser');
      p.sysnote = yes; saveLayout();
    }) : null,
    box('When closed, on this device', !!PUSH.id, yes => yes ? PUSH.on() : PUSH.off(), PUSH.able ? null : !window.isSecureContext ? 'Needs https' : ios ? 'Share → Add to Home Screen, then turn this on there' : 'Not available in this browser'),
    !PUSH.able && ios ? h('span', { class: 'dim' }, 'Add to Home Screen first') : null,
  ];
}
