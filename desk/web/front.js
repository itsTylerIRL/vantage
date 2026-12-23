/* the visitors' page: a small desktop with whatever the owner chose to show. it knows
   nothing but /apps/vantage/front.json, a copy the owner saved, and asks for nothing else */
'use strict';
(() => {
  const $ = s => document.querySelector(s), SHIP = document.body.dataset.ship, SHORT = SHIP.length > 28 ? SHIP.slice(0, 7) + '_' + SHIP.slice(-6) : SHIP, PHONE = matchMedia('(max-width: 759px)');
  const h = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const k in o) k === 'class' ? e.className = o[k] : k.startsWith('on') ? e.addEventListener(k.slice(2), o[k]) : o[k] != null && e.setAttribute(k, o[k]); e.append(...kids.flat().filter(x => x != null && x !== false)); return e; };
  const SVG = { min: 'M5 18h14', max: 'M5 5h14v14H5z', x: 'M6 6l12 12M18 6L6 18', tab: 'M14 4h6v6M20 4l-9 9M10 5H4v15h15v-6' };
  const svg = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', SVG[n]); s.append(p); return s; };
  const here = u => typeof u === 'string' && /^\/(?![/\\])/.test(u), away = u => typeof u === 'string' && /^https?:\/\//.test(u), pic = u => typeof u === 'string' && /^(data:image\/|https:\/\/)/.test(u);
  let D = { apps: [] }, z = 1, top = null; const wins = new Map();

  function icon(a, cls = '') {
    const e = h('span', { class: 'ic ' + cls }, (a.title || '?')[0].toUpperCase());
    if (/^#[\da-f]{6}$/i.test(a.color)) { e.style.backgroundColor = a.color; const n = parseInt(a.color.slice(1), 16); if ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 165) e.style.color = '#10181e'; }
    if (pic(a.icon)) { const i = new Image(); i.onload = () => { e.style.backgroundImage = `url("${a.icon.replace(/["\\\n]/g, encodeURIComponent)}")`; e.textContent = ''; }; i.src = a.icon; }
    return e;
  }

  /* ---- windows ---- */
  const focus = w => {
    top = w || null; for (const x of wins.values()) x.el.classList.toggle('top', x === w);
    if (w) { w.el.classList.remove('min'); w.el.style.zIndex = ++z; }
    const at = w ? '#' + w.a.href : location.pathname; if (location.hash !== (w ? at : '')) history.replaceState(history.state, '', at);
    bar();
  };
  const under = () => focus([...wins.values()].filter(x => !x.el.classList.contains('min')).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]);
  const close = w => { w.el.remove(); wins.delete(w.a.href); if (top === w) under(); else bar(); };
  const hide = w => { w.el.classList.add('min'); under(); };
  const home = () => { for (const w of wins.values()) w.el.classList.add('min'); focus(null); };
  const bar = () => $('#bar').replaceChildren(...[...wins.values()].map(w => h('button', { class: w === top ? 'on' : '', title: w.a.title, onclick: () => w === top ? hide(w) : focus(w) }, icon(w.a, 's'), h('span', {}, w.a.title))));
  function open(a) {
    if (!here(a.href)) return;
    if (wins.has(a.href)) return focus(wins.get(a.href));
    const { clientWidth: W, clientHeight: H } = $('#work'), n = wins.size % 6, w0 = Math.min(980, W * .82), h0 = Math.min(700, H * .86);
    const f = h('iframe', { src: a.href, title: a.title }), big = () => el.classList.toggle('max');
    const bt = h('div', { class: 'wt' }, icon(a, 's'), h('span', { class: 't' }, a.title), h('a', { href: a.href, target: '_blank', title: 'Open in a tab' }, svg('tab')), h('button', { title: 'Minimise', onclick: () => hide(w) }, svg('min')), h('button', { class: 'big', title: 'Maximise', onclick: big }, svg('max')), h('button', { title: 'Close', onclick: () => close(w) }, svg('x')));
    const el = h('section', { class: 'win', 'aria-label': a.title }, bt, f, ['e', 's', 'c'].map(k => h('i', { class: 'rz ' + k, onpointerdown: e => drag(e, k) })));
    Object.assign(el.style, { width: w0 + 'px', height: h0 + 'px', left: Math.max(0, (W - w0) / 2 + n * 26 - 40) + 'px', top: Math.max(0, (H - h0) / 2 + n * 22 - 30) + 'px' });
    const w = { a, el };
    const drag = (e, k) => {
      if (e.button || e.target.closest('button, a') || PHONE.matches || (!k && el.classList.contains('max'))) return;
      e.preventDefault(); focus(w); document.body.classList.add('drag');
      const [x, y, l, t, ww, hh] = [e.clientX, e.clientY, el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight], { clientWidth: W, clientHeight: H } = $('#work');
      const mv = v => { const dx = v.clientX - x, dy = v.clientY - y; if (!k) { el.style.left = Math.max(80 - ww, Math.min(W - 80, l + dx)) + 'px'; el.style.top = Math.max(0, Math.min(H - 30, t + dy)) + 'px'; } if (k === 'e' || k === 'c') el.style.width = Math.max(280, ww + dx) + 'px'; if (k === 's' || k === 'c') el.style.height = Math.max(180, hh + dy) + 'px'; };
      const up = () => { document.body.classList.remove('drag'); for (const [n, g] of [['pointermove', mv], ['pointerup', up], ['pointercancel', up]]) removeEventListener(n, g); };
      for (const [n, g] of [['pointermove', mv], ['pointerup', up], ['pointercancel', up]]) addEventListener(n, g);
    };
    bt.addEventListener('pointerdown', e => drag(e)); bt.addEventListener('dblclick', e => { if (!e.target.closest('button, a')) big(); });
    el.addEventListener('pointerdown', () => { if (top !== w) focus(w); });
    f.addEventListener('load', () => {
      let p = null; try { p = f.contentWindow.location.pathname; f.contentWindow.addEventListener('pointerdown', () => { if (top !== w) focus(w); }); } catch { }
      if (p === '/' || p === '/apps/vantage/front') close(w); // its own way home
      else if (p && p.startsWith('/~/login')) f.replaceWith(h('div', { class: 'msg' }, `${a.title} isn’t open to visitors`));
    });
    wins.set(a.href, w); $('#wins').append(el); focus(w);
    if (PHONE.matches) history.pushState({ win: a.href }, '', '#' + a.href);
  }
  addEventListener('popstate', () => { if (PHONE.matches && top) home(); }); // back shows the icons again
  addEventListener('blur', () => setTimeout(() => { for (const w of wins.values()) if (document.activeElement === w.el.querySelector('iframe') && top !== w) focus(w); }));

  /* ---- the page ---- */
  const rgb = c => /^#[\da-f]{6}$/i.test(c) ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : [139, 233, 253];
  const lum = c => c.map(x => (x /= 255) <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((n, x, i) => n + x * [.2126, .7152, .0722][i], 0);
  function draw(d) {
    D = d && typeof d === 'object' ? d : {}; D.apps = (Array.isArray(D.apps) ? D.apps : []).filter(a => a && (here(a.href) || away(a.href))); const light = !!D.light, st = document.documentElement;
    let c = rgb(D.accent); if (light) for (let i = 0; i < 60 && .84 / (lum(c) + .05) < 4.9; i++) c = c.map(x => x * .94);
    let two = /^#[\da-f]{6}$/i.test(D.accent2) && D.accent2 !== '#bd93f9' ? rgb(D.accent2) : null; if (two && light) for (let i = 0; i < 60 && .84 / (lum(two) + .05) < 4.9; i++) two = two.map(x => x * .94);
    c = c.map(Math.round); st.classList.toggle('light', light); st.style.setProperty('--acc-rgb', c.join(', ')); $('meta[name=theme-color]').content = light ? '#e9eef1' : '#000000';
    const k = Math.max(0, Math.min(90, D.dim == null ? 45 : +D.dim || 0)) / 100, v = light ? '233,238,241' : '0,0,0';
    $('#wall').style.backgroundImage = D.wall === 'image' && D.poster ? `linear-gradient(rgba(${v},${k}), rgba(${v},${k})), url("/apps/vantage/front.jpg?v=${+D.poster || 0}")` : '';
    WALL.color(c, light, two); WALL.run(!D.wall || D.wall === 'isoline', D.motion !== false);
    const face = pic(D.sigil) ? D.sigil : null, name = D.name || SHORT, str = x => typeof x === 'string' && x.trim() ? x : null; document.title = name;
    $('#who').replaceChildren(...[face && h('img', { src: face, alt: '' }), h('span', {}, SHORT)].filter(Boolean)); $('#who').title = SHIP; $('#who').onclick = home;
    const id = h('button', { class: 'ship', title: 'Copy', onclick: () => navigator.clipboard && navigator.clipboard.writeText(SHIP).then(() => { id.classList.add('ok'); setTimeout(() => id.classList.remove('ok'), 900); }, () => { }) }, SHIP);
    const band = h('div', { class: 'band' }, face && h('img', { src: face, alt: '' }));
    $('#home').replaceChildren(h('article', { class: 'card' + (face ? '' : ' bare') }, band, face && h('img', { class: 'face', src: face, alt: SHIP }),
      h('div', { class: 'who' }, h('h1', {}, name), id, str(D.status) && h('div', { class: 'status' }, D.status), str(D.about) && h('p', { class: 'say' }, D.about),
        str(D.rank) && h('div', { class: 'facts' }, h('span', {}, D.rank), str(D.sponsor) && h('span', {}, 'sponsor ', h('b', {}, D.sponsor)))),
      D.apps.length ? h('div', { class: 'apps' }, D.apps.map(a => h('a', { class: 'app', href: a.href, title: a.title, ...(away(a.href) ? { target: '_blank', rel: 'noopener' } : { onclick: e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); open(a); } }) }, icon(a), h('span', { class: 't' }, a.title)))) : null));
    tick();
  }
  const tick = () => { const n = new Date(); $('#clock').textContent = D.clock === false ? '' : n.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) + '  ' + n.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }); };
  setInterval(tick, 5000);
  let live = false; // the editor shows changes here before they're saved
  addEventListener('message', e => { if (e.origin === location.origin && e.source === parent && parent !== self && e.data && e.data.front) { live = true; draw(e.data.front); } });
  fetch('/apps/vantage/front.json', { credentials: 'same-origin' }).then(r => r.ok ? r.json() : {}).catch(() => ({})).then(d => {
    if (!live) draw(d);
    const at = decodeURIComponent(location.hash.slice(1)), a = D.apps.find(x => x.href === at); if (a) open(a);
  });
})();
