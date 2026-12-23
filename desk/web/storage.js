/* vantage storage: the S3 bucket %storage holds the keys to, the same one Tlon
   uploads to. urls are signed here, in the page; listing and deleting go through
   the ship, since buckets seldom let web pages do either. uploads go straight up. */
'use strict';
SYS.storage = { title: 'Storage', icon: 'cloud', w: 900, h: 600 };

/* ---- sha-256 and hmac (crypto.subtle is missing on plain http) ---- */
const S3K = (() => { const k = [], r = []; for (let n = 2; k.length < 64; n++) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) { const f = x => (x - Math.floor(x)) * 2 ** 32 | 0; if (r.length < 8) r.push(f(Math.sqrt(n))); k.push(f(Math.cbrt(n))); } } return { k, r }; })();
const utf8 = s => new TextEncoder().encode(s);
function sha256(m) {
  if (typeof m === 'string') m = utf8(m);
  const n = m.length, b = new Uint8Array(((n + 8 >> 6) + 1) * 64), v = new DataView(b.buffer), H = [...S3K.r], w = new Int32Array(64), ro = (x, c) => x >>> c | x << 32 - c;
  b.set(m); b[n] = 128; v.setUint32(b.length - 4, n * 8); v.setUint32(b.length - 8, n / 2 ** 29);
  for (let o = 0; o < b.length; o += 64) {
    let [a, B, c, d, e, f, g, h2] = H;
    for (let i = 0; i < 64; i++) {
      w[i] = i < 16 ? v.getInt32(o + i * 4) : (ro(w[i - 2], 17) ^ ro(w[i - 2], 19) ^ w[i - 2] >>> 10) + w[i - 7] + (ro(w[i - 15], 7) ^ ro(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 16] | 0;
      const t1 = h2 + (ro(e, 6) ^ ro(e, 11) ^ ro(e, 25)) + (e & f ^ ~e & g) + S3K.k[i] + w[i] | 0, t2 = (ro(a, 2) ^ ro(a, 13) ^ ro(a, 22)) + (a & B ^ a & c ^ B & c) | 0;
      h2 = g; g = f; f = e; e = d + t1 | 0; d = c; c = B; B = a; a = t1 + t2 | 0;
    }
    [a, B, c, d, e, f, g, h2].forEach((x, i) => { H[i] = H[i] + x | 0; });
  }
  const out = new Uint8Array(32), ov = new DataView(out.buffer); H.forEach((x, i) => ov.setInt32(i * 4, x)); return out;
}
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
function hmac(key, msg) {
  if (typeof key === 'string') key = utf8(key); if (typeof msg === 'string') msg = utf8(msg);
  if (key.length > 64) key = sha256(key);
  const k = new Uint8Array(64); k.set(key);
  const cat = (a, b) => { const c = new Uint8Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; };
  return sha256(cat(k.map(x => x ^ 0x5c), sha256(cat(k.map(x => x ^ 0x36), msg))));
}
const enc3 = s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
const s3Base = endpoint => new URL(/^https?:\/\//.test(endpoint) ? endpoint : 'https://' + endpoint);
/* a presigned url (AWS signature v4, path style) */
function presign(cfg, method, { bucket = cfg.currentBucket, key = '', query = {}, expires = 3600, at = new Date() } = {}) {
  const u = s3Base(cfg.endpoint), region = cfg.region || 'us-east-1';
  const amz = at.toISOString().replace(/[-:]|\.\d+/g, ''), day = amz.slice(0, 8), scope = `${day}/${region}/s3/aws4_request`;
  const path = u.pathname.replace(/\/+$/, '') + (bucket ? '/' + enc3(bucket) : '') + '/' + key.split('/').map(enc3).join('/');
  const all = { ...query, 'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': `${cfg.accessKeyId}/${scope}`, 'X-Amz-Date': amz, 'X-Amz-Expires': expires, 'X-Amz-SignedHeaders': 'host' };
  const qs = Object.keys(all).map(k => [enc3(k), enc3(all[k])]).sort((a, b) => a[0] < b[0] ? -1 : 1).map(x => x.join('=')).join('&');
  const canon = [method, path, qs, 'host:' + u.host, '', 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const sign = ['AWS4-HMAC-SHA256', amz, scope, hex(sha256(canon))].join('\n');
  const sig = hex(hmac(['s3', 'aws4_request'].reduce((k, x) => hmac(k, x), hmac(hmac('AWS4' + cfg.secretAccessKey, day), region)), sign));
  return `${u.origin}${path}?${qs}&X-Amz-Signature=${sig}`;
}
async function loadS3() {
  const [c, k] = await Promise.all([scry('storage', '/configuration'), scry('storage', '/credentials')]);
  return { ...c['storage-update'].configuration, ...k['storage-update'].credentials };
}
const s3Ready = c => !!(c.endpoint && c.accessKeyId && c.secretAccessKey && c.currentBucket);
const s3Public = (c, key) => { const p = key.split('/').map(enc3).join('/'); return c.publicUrlBase ? new URL(p, c.publicUrlBase.replace(/\/*$/, '/')).href : s3Base(c.endpoint).href.replace(/\/$/, '') + '/' + enc3(c.currentBucket) + '/' + p; };
async function s3Call(method, url) { // through the ship
  const r = await req(API + '/s3', { method: 'POST', body: JSON.stringify({ method, url }), headers: { 'content-type': 'application/json' } });
  const t = await r.text(), x = t.trim().startsWith('<') ? new DOMParser().parseFromString(t, 'text/xml') : null;
  if (!r.ok) throw new Error((x && x.querySelector('Error > Message, Error > Code') || {}).textContent || (r.status === 502 ? 'The bucket did not answer' : 'http ' + r.status));
  return x;
}
async function s3List(c, prefix, token) {
  const x = await s3Call('GET', presign(c, 'GET', { query: { 'list-type': 2, delimiter: '/', 'max-keys': 500, prefix, ...(token ? { 'continuation-token': token } : {}) } }));
  if (!x || !x.documentElement || x.documentElement.localName !== 'ListBucketResult') throw new Error('That endpoint does not answer like S3');
  const kids = n => [...x.documentElement.children].filter(e => e.localName === n), get = (e, n) => { const f = [...e.children].find(q => q.localName === n); return f ? f.textContent : ''; };
  return { dirs: kids('CommonPrefixes').map(e => get(e, 'Prefix')), files: kids('Contents').map(e => ({ key: get(e, 'Key'), size: +get(e, 'Size'), at: Date.parse(get(e, 'LastModified')) })).filter(f => f.key !== prefix), next: get(x.documentElement, 'IsTruncated') === 'true' ? get(x.documentElement, 'NextContinuationToken') : '' };
}
function s3Put(c, key, file, pub, onp) {
  const DO = s3Base(c.endpoint).hostname.endsWith('.digitaloceanspaces.com');
  const go = acl => new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('PUT', presign(c, 'PUT', { key, query: acl ? { 'x-amz-acl': 'public-read' } : {} }));
    x.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    if (acl && DO) x.setRequestHeader('x-amz-acl', 'public-read');
    x.upload.onprogress = e => e.lengthComputable && onp(e.loaded / e.total);
    x.onload = () => ok(x.status); x.onerror = () => { const e = new Error('blocked'); e.cors = true; no(e); };
    x.send(file);
  });
  return go(pub).then(s => s === 400 && pub ? go(false) : s).then(s => { if (s < 200 || s > 299) throw new Error('http ' + s); }); // some buckets refuse per-file permissions
}
const corsRule = () => JSON.stringify([{ AllowedOrigins: [location.origin], AllowedMethods: ['GET', 'PUT', 'HEAD'], AllowedHeaders: ['*'], ExposeHeaders: ['ETag'], MaxAgeSeconds: 3600 }], null, 2);
const isPic = k => /\.(png|jpe?g|gif|webp|svg|avif)$/i.test(k);

VIEWS.storage = (root, w) => {
  const pane = h('div', { class: 'pane' }); root.append(pane);
  const st = { cfg: null, tab: 'files', prefix: '', dirs: [], files: [], next: '', sel: new Set(), open: null, q: '', err: '', busy: true, pub: true, ups: [], form: null };
  let turn = 0;
  const load = async more => {
    const my = ++turn;
    if (!more) Object.assign(st, { dirs: [], files: [], next: '', sel: new Set() });
    st.err = ''; st.busy = true; draw();
    try { const r = await s3List(st.cfg, st.prefix, more ? st.next : ''); if (my !== turn) return; st.dirs.push(...r.dirs); st.files.push(...r.files); st.next = r.next; } catch (e) { if (my === turn) st.err = e.message; }
    if (my !== turn) return;
    st.busy = false; draw();
  };
  const go = p => { st.prefix = p; st.open = null; st.q = ''; load(); };
  const del = async keys => {
    if (!await confirmAct(keys.length === 1 ? `Delete ${keys[0]}? Anything that links to it breaks.` : `Delete ${keys.length} files? Anything that links to them breaks.`)) return;
    let n = 0; try { for (const k of keys) { await s3Call('DELETE', presign(st.cfg, 'DELETE', { key: k })); n++; } toast(`Deleted ${n}`, 'ok'); } catch (e) { toast(`Deleted ${n} of ${keys.length}: ${e.message}`, 'bad'); }
    st.open = null; load();
  };
  async function upload(files) {
    const pre = st.prefix, pub = st.pub, have = new Set(st.files.map(f => f.key));
    const list = files.map(f => ({ f, key: pre + f.name.replace(/[^\w.\-]+/g, '-'), p: 0 }));
    const over = list.filter(x => have.has(x.key)); if (over.length && !await confirmAct(`Replace ${over.map(x => x.f.name).join(', ')}?`)) return;
    st.ups = list; drawUps();
    for (const x of list) try { await s3Put(st.cfg, x.key, x.f, pub, p => { x.p = p; drawUps(); }); x.p = 1; x.ok = true; drawUps(); } catch (e) { x.err = e.cors ? 'CORS' : e.message; drawUps(); if (e.cors) break; }
    if (list.some(x => x.ok)) { if (list.every(x => x.ok)) st.ups = []; if (st.prefix === pre) load(); }
  }
  const upsEl = h('div');
  const drawUps = () => clear(upsEl, st.ups.map(x => h('div', { class: 'upr' }, h('span', { class: 'mono grow ell' }, x.f.name), x.err ? h('span', { class: 'bad' }, x.err === 'CORS' ? 'the bucket refuses uploads from this page' : x.err) : h('span', { class: 'mbar' }, h('i', { style: { width: x.p * 100 + '%' } })), x.err === 'CORS' ? h('button', { class: 'btn', title: 'Paste this into the bucket’s CORS settings', onclick: () => navigator.clipboard.writeText(corsRule()).then(() => toast('Copied', 'ok')) }, icon('copy'), 'CORS rule') : null, x.err ? h('button', { class: 'wb', onclick: () => { st.ups = st.ups.filter(y => y !== x); drawUps(); } }, icon('x')) : null)));
  const setCfg = async acts => { for (const a of acts) await CH.poke('storage', 'storage-action', a); st.cfg = await loadS3(); };

  const filesTab = b => {
    const c = st.cfg;
    if (!s3Ready(c)) return add(b, h('div', { class: 'empty' }, c.service === 'presigned-url' ? 'Tlon hosts this ship’s uploads, and has no way to list them' : 'No bucket set up', h('div', { style: { marginTop: '10px' } }, h('button', { class: 'btn pri', onclick: () => { st.tab = 'settings'; draw(); } }, 'Set up'))));
    const crumbs = st.prefix.split('/').filter(Boolean), list = h('div', { class: 'scroll' }), det = h('div', { class: 'main' });
    const pick = () => h('input', { type: 'file', multiple: true, onchange: e => upload([...e.target.files]) }).click();
    const q = h('input', { class: 'inp', placeholder: 'Filter', value: st.q, oninput: () => { st.q = q.value.toLowerCase(); drawList(); } });
    const bulk = h('button', { class: 'btn danger', onclick: () => del([...st.sel]) });
    const drawBulk = () => { bulk.style.display = st.sel.size ? '' : 'none'; clear(bulk, icon('trash'), st.sel.size); };
    const row = f => h('div', { class: 'ob' + (st.open === f ? ' on' : ''), onclick: () => { st.open = f; split.classList.add('det'); $$('.ob.on', list).forEach(e => e.classList.remove('on')); rowOf.get(f).classList.add('on'); drawDet(); } },
      h('input', { type: 'checkbox', checked: st.sel.has(f.key), onclick: e => { e.stopPropagation(); e.target.checked ? st.sel.add(f.key) : st.sel.delete(f.key); drawBulk(); } }),
      isPic(f.key) ? h('img', { loading: 'lazy', src: presign(c, 'GET', { key: f.key }), alt: '' }) : icon('file'), h('span', { class: 'grow ell', title: f.key }, f.key.slice(st.prefix.length)), h('span', { class: 'mono dim' }, bytes(f.size)), h('span', { class: 'mono faint dt' }, new Date(f.at).toLocaleDateString()));
    const rowOf = new Map();
    const drawList = () => {
      const hit = k => !st.q || k.slice(st.prefix.length).toLowerCase().includes(st.q);
      const ds = st.dirs.filter(hit), fs = st.files.filter(f => hit(f.key)).sort((a, z) => z.at - a.at);
      rowOf.clear(); fs.forEach(f => rowOf.set(f, row(f)));
      clear(list, st.err ? h('div', { class: 'banner' }, st.err, h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: () => load() }, 'Retry')) : null,
        ds.map(d => h('div', { class: 'ob', onclick: () => go(d) }, icon('folder', 'acc'), h('span', { class: 'grow ell' }, d.slice(st.prefix.length)))), [...rowOf.values()],
        st.busy ? busy() : !ds.length && !fs.length && !st.err ? h('div', { class: 'empty' }, 'Empty') : null,
        st.next && !st.busy ? h('button', { class: 'btn older', onclick: () => load(true) }, 'More') : null);
      drawBulk();
    };
    const drawDet = () => {
      const f = st.open; if (!f) return clear(det, h('div', { class: 'empty' }, st.files.length + (st.next ? '+' : '') + ' files · ' + bytes(st.files.reduce((n, x) => n + x.size, 0))));
      const src = presign(c, 'GET', { key: f.key }), pub = s3Public(c, f.key), v = /\.(mp4|webm|mov)$/i.test(f.key), a = /\.(mp3|ogg|wav|m4a)$/i.test(f.key);
      clear(det, h('button', { class: 'btn mback', onclick: () => { st.open = null; split.classList.remove('det'); drawList(); } }, '‹ Files'),
        h('div', { class: 'prv' }, isPic(f.key) ? h('img', { src, alt: '' }) : v ? h('video', { src, controls: true }) : a ? h('audio', { src, controls: true }) : icon('file')),
        h('div', { class: 'pad' }, h('div', { class: 'acts' }, h('button', { class: 'btn pri', onclick: () => navigator.clipboard.writeText(pub).then(() => toast('Copied', 'ok')) }, icon('copy'), 'Link'), h('a', { class: 'btn', href: src, target: '_blank', rel: 'noopener' }, icon('pop'), 'Open'), isPic(f.key) ? h('button', { class: 'btn', onclick: async () => {
            // a bucket that lets pages read it gives us a copy to keep on the ship; else link to it
            try { const r = await fetch(src); if (!r.ok) throw 0; return void wallFrom(await r.blob()); } catch { }
            try { await tryImage(pub); Object.assign(S.L.prefs, { wallUrl: pub }); setWall('image'); } catch { toast('The bucket won’t show that picture', 'bad'); }
          } }, icon('image'), 'Wallpaper') : null, h('button', { class: 'btn danger', onclick: () => del([f.key]) }, icon('trash'), 'Delete')),
          kvf('Name', h('span', { class: 'mono' }, f.key)), kvf('Size', bytes(f.size)), kvf('Changed', fmtDate(f.at / 1000)), kvf('Link', h('span', { class: 'mono' }, pub))));
    };
    const split = h('div', { class: 'split md obs' + (st.open ? ' det' : '') }, list, det);
    list.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); list.classList.add('drop'); } });
    list.addEventListener('dragleave', () => list.classList.remove('drop'));
    list.addEventListener('drop', e => { e.preventDefault(); list.classList.remove('drop'); if (e.dataTransfer.files.length) upload([...e.dataTransfer.files]); });
    add(b, h('div', { class: 'fhead obh' },
      c.buckets.length > 1 ? h('select', { class: 'inp', onchange: async e => { try { await setCfg([{ 'set-current-bucket': e.target.value }]); } catch { toast('Could not switch', 'bad'); } go(''); } }, c.buckets.map(x => h('option', { value: x, selected: x === c.currentBucket }, x))) : null,
      h('span', { class: 'mono grow ell crumbs' }, h('a', { onclick: () => go('') }, c.buckets.length > 1 ? '/' : c.currentBucket), crumbs.map((x, i) => [i || c.buckets.length < 2 ? ' / ' : ' ', h('a', { onclick: () => go(crumbs.slice(0, i + 1).join('/') + '/') }, x)])), q, bulk,
      h('label', { class: 'row', title: 'Anyone with the link can see new uploads, as with Tlon’s' }, h('input', { type: 'checkbox', checked: st.pub, onchange: e => { st.pub = e.target.checked; } }), 'public'),
      h('button', { class: 'btn ib', title: 'New folder', onclick: () => { const n = window.prompt('Folder'); const x = n && n.trim().replace(/[^\w.\-]+/g, '-'); if (x) go(st.prefix + x + '/'); } }, icon('folder')),
      st.files.some(f => isPic(f.key)) ? h('button', { class: 'btn', title: 'Shuffle this folder’s pictures as the wallpaper', onclick: () => { SHUF.use({ at: 's3', bucket: c.currentBucket, prefix: st.prefix }); toast('Shuffling this folder', 'ok'); } }, icon('image'), 'Shuffle') : null,
      h('button', { class: 'btn pri', onclick: pick }, icon('up'), 'Upload')), upsEl, split);
    drawList(); drawDet(); drawUps();
  };
  const settingsTab = b => {
    const c = st.cfg, f = st.form || (st.form = { endpoint: c.endpoint, accessKeyId: c.accessKeyId, secretAccessKey: '', region: c.region, publicUrlBase: c.publicUrlBase, bucket: '' });
    const inp = (k, ph, type) => h('input', { class: 'inp', style: { width: '100%' }, type: type || 'text', placeholder: ph || '', value: f[k], autocomplete: 'off', spellcheck: 'false', oninput: e => { f[k] = e.target.value; } });
    const ACT = { endpoint: 'set-endpoint', accessKeyId: 'set-access-key-id', secretAccessKey: 'set-secret-access-key', region: 'set-region', publicUrlBase: 'set-public-url-base' };
    const run = async acts => { try { await setCfg(acts); toast('Saved', 'ok'); st.form = null; if (s3Ready(st.cfg)) { st.prefix = ''; load(); } else draw(); } catch (e) { toast('Not saved: ' + e.message, 'bad'); } };
    add(b, h('div', { class: 'scroll' }, h('div', { class: 'pad', style: { maxWidth: '560px' } },
      kvf('Service', h('select', { class: 'inp', onchange: e => run([{ 'toggle-service': e.target.value }]) }, h('option', { value: 'credentials', selected: c.service === 'credentials' }, 'S3 bucket'), h('option', { value: 'presigned-url', selected: c.service === 'presigned-url' }, 'Tlon hosting'))),
      kvf('Endpoint', inp('endpoint', 's3.us-east-1.amazonaws.com')), kvf('Region', inp('region', 'us-east-1')), kvf('Access key', inp('accessKeyId')),
      kvf('Secret', inp('secretAccessKey', c.secretAccessKey ? '•••••••• saved' : '', 'password')), kvf('Public URL', inp('publicUrlBase', 'https://')),
      h('div', { class: 'acts', style: { marginBottom: '14px' } }, h('button', { class: 'btn pri', onclick: () => {
        const acts = Object.keys(ACT).filter(k => k === 'secretAccessKey' ? f[k] : f[k].trim() !== c[k]).map(k => ({ [ACT[k]]: f[k].trim() }));
        if (f.publicUrlBase.trim() && !/^https?:\/\/./.test(f.publicUrlBase.trim())) return toast('Public URL needs https://', 'bad');
        acts.length ? run(acts) : toast('Nothing changed');
      } }, 'Save'), h('button', { class: 'btn', onclick: () => navigator.clipboard.writeText(corsRule()).then(() => toast('Copied', 'ok')) }, icon('copy'), 'CORS rule')),
      h('div', { class: 'lbl sec' }, 'Buckets'),
      c.buckets.map(x => h('div', { class: 'f' }, h('span', { class: 'mono', style: { flex: 1 } }, x), h('span', { class: 'row', style: { flex: 'none' } }, x === c.currentBucket ? h('span', { class: 'chip ok' }, 'in use') : h('button', { class: 'btn', onclick: () => run([{ 'set-current-bucket': x }]) }, 'Use'),
        h('button', { class: 'btn ib', title: 'Forget (keeps the files)', onclick: async () => { if (await confirmAct(`Forget ${x}? Its files stay in the bucket.`)) run([{ 'remove-bucket': x }]); } }, icon('x'))))),
      h('div', { class: 'row', style: { marginTop: '8px' } }, inp('bucket', 'bucket name'), h('button', { class: 'btn', onclick: () => { const x = f.bucket.trim(); if (x) run([{ 'add-bucket': x }, ...(c.currentBucket ? [] : [{ 'set-current-bucket': x }])]); } }, icon('plus'), 'Add')))));
  };
  const draw = () => {
    if (!st.cfg) return clear(pane, st.err ? h('div', { class: 'empty' }, st.err) : busy());
    const at = scrollOf(pane), b = h('div', { class: 'main' });
    clear(pane, h('div', { class: 'tabs' }, ['files', 'settings'].map(x => h('button', { class: 'tab' + (st.tab === x ? ' on' : ''), onclick: () => { st.tab = x; st.form = null; draw(); } }, x))), b);
    (st.tab === 'files' ? filesTab : settingsTab)(b); at();
  };
  w.layers = () => st.tab !== 'files' ? [() => { st.tab = 'files'; draw(); }] : [...st.prefix.split('/').filter(Boolean).map((_, i, a) => () => go(a.slice(0, i).map(x => x + '/').join(''))), ...(st.open ? [() => { st.open = null; draw(); }] : [])];
  draw();
  loadS3().then(c => { st.cfg = c; st.busy = false; s3Ready(c) ? load() : draw(); }).catch(() => { st.err = 'This ship has no %storage agent (it comes with Landscape)'; draw(); });
};
