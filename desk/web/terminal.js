/* vantage terminal: dojo sessions through %herm, the ship's own terminal agent.
   it opens its own session, so the one in your real terminal isn't disturbed.
   sessions live on the ship: closing the window leaves them running. */
'use strict';
SYS.terminal = { title: 'Terminal', icon: 'term', w: 820, h: 520 };

const TERMS = {}; // session → { lines, x, y }: kept in this page only, never saved (it can hold secrets)
const TERM_MAX = 3000;
const termFor = ses => TERMS[ses] || (TERMS[ses] = { lines: [], x: 0, y: 0 });
const tintCss = t => !t ? '' : typeof t === 'object' ? `rgb(${+t.r},${+t.g},${+t.b})` : ({ r: '#ff5555', g: '#50fa7b', b: '#6f9bff', c: '#8be9fd', m: '#ff79c6', y: '#f1fa8c', k: '#555', w: '#eaeaea' })[t] || '';

/* apply one blit. rows count up from the bottom of the screen, like dill's */
function blitTo(t, b, fx) {
  if (!b) return;
  const row = () => { while (t.lines.length <= t.y) t.lines.unshift({ c: [] }); return t.lines[t.lines.length - 1 - t.y]; };
  const put = (chars, st) => { const r = row(); while (r.c.length < t.x) r.c.push([' ', null]); chars.forEach((c, i) => { r.c[t.x + i] = [c, st]; }); r.el = null; return chars.length; };
  if ('mor' in b) b.mor.forEach(x => blitTo(t, x, fx));
  else if ('hop' in b) { row().el = null; if (typeof b.hop === 'number') { t.x = b.hop; t.y = 0; } else { t.x = b.hop.x; t.y = Math.min(b.hop.y, t.h || 24); } row().el = null; }
  else if ('put' in b) put(b.put, null);
  else if ('klr' in b) {
    const x0 = t.x;
    for (const s of b.klr) {
      const d = (s.stye.deco || []).filter(Boolean), st = { fg: tintCss(s.stye.fore), bg: tintCss(s.stye.back), b: d.includes('br'), u: d.includes('un'), i: d.includes('bl') };
      t.x += put(s.text, st.fg || st.bg || st.b || st.u || st.i ? st : null);
    }
    t.x = x0;
  } else if ('nel' in b) { row().el = null; if (t.y) t.y--; else { t.lines.push({ c: [] }); if (t.lines.length > TERM_MAX) t.lines.splice(0, t.lines.length - TERM_MAX); } t.x = 0; }
  else if ('wyp' in b) { const r = row(); r.c = []; r.el = null; }
  else if ('clr' in b) { t.lines = []; t.x = t.y = 0; }
  else if ('bel' in b) fx.bell();
  else if ('url' in b) fx.url(b.url);
  else if ('sav' in b || 'sag' in b) fx.file(b.sav || b.sag);
}
function lineEl(l, cur) {
  const e = h('div', { class: 'tl' });
  let run = '', st, flush = () => { if (!run) return; const y = st; e.append(y ? h('span', { style: { color: y.i && y.bg ? y.bg : y.fg, background: y.bg, fontWeight: y.b ? 700 : '', textDecoration: y.u ? 'underline' : '' } }, run) : run); run = ''; };
  const cs = cur == null || l.c.length > cur ? l.c : [...l.c, ...Array(cur + 1 - l.c.length).fill([' ', null])];
  cs.forEach(([c, s] = [' ', null], i) => {
    if (i === cur) { flush(); e.append(h('span', { class: 'cur' }, c)); return; }
    if (s !== st) { flush(); st = s; }
    run += c;
  });
  flush();
  if (!e.firstChild) e.append('\u200b');
  return e;
}

VIEWS.terminal = (root, w) => {
  let ses = (w.opts && w.opts.session) ?? 'vantage', off = null, t = null, live = false, size = [0, 0], gone = false, turn = 0;
  const out = h('div', { class: 'tout' }), scr = h('div', { class: 'tscr' }, out), sel = h('button', { class: 'btn' });
  const ta = h('textarea', { class: 'tin', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', autocorrect: 'off', 'aria-label': 'Terminal input' });
  const state = h('span', { class: 'mono warn' });
  const key = (label, belt, title) => h('button', { class: 'btn', title, onpointerdown: e => e.preventDefault(), onclick: () => { send(belt); ta.focus(); } }, label);
  const ctl = k => ({ mod: { mod: 'ctl', key: k } });
  const keys = h('div', { class: 'tkeys' }, key('tab', ctl('i')), key('^C', ctl('c')), key('^U', ctl('u')), key('^X', ctl('x'), 'Switch app'), key('↑', { aro: 'u' }), key('↓', { aro: 'd' }), key('←', { aro: 'l' }), key('→', { aro: 'r' }),
    h('button', { class: 'btn', onclick: async () => { try { type(await navigator.clipboard.readText()); } catch { toast('Long-press to paste', 'bad'); } ta.focus(); } }, 'paste'));
  root.append(h('div', { class: 'pane term' }, h('div', { class: 'fhead' }, sel, state, h('span', { class: 'grow' }), h('button', { class: 'btn', onclick: () => { t.lines = t.lines.slice(-1); draw(true); send(ctl('l')); } }, 'Clear')), scr, keys, ta));
  const label = s => s === '' ? 'main' : s;

  /* ---- output ---- */
  let raf = 0;
  const draw = now => { if (now) return paint(); if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); };
  const paint = () => {
    const stick = scr.scrollHeight - scr.scrollTop - scr.clientHeight < 40, cy = t.lines.length - 1 - t.y;
    const els = t.lines.map((l, i) => l.el && i !== cy && !l.cur ? l.el : (l.cur = i === cy, l.el = lineEl(l, i === cy ? t.x : null)));
    // touch only what changed, so a selection further up survives
    let i = 0; const old = out.children;
    while (i < els.length && old[i] === els[i]) i++;
    if (i < els.length || old.length > els.length) { while (old.length > i) old[old.length - 1].remove(); out.append(...els.slice(i)); }
    if (stick) scr.scrollTop = scr.scrollHeight;
  };
  const fx = {
    bell() { scr.classList.add('bell'); setTimeout(() => scr.classList.remove('bell'), 120); },
    url(u) { if (/^https?:\/\//.test(u)) richToast('sys:terminal', u, () => window.open(u, '_blank', 'noopener'), 'Open', 12000); },
    file(f) { const n = Array.isArray(f.path) ? f.path : String(f.path).split('/').filter(Boolean); h('a', { href: 'data:application/octet-stream;base64,' + f.file, download: n.slice(-2).join('.') || 'file' }).click(); },
  };

  /* ---- input: ordered, one request at a time ---- */
  const q = []; let busy = false;
  const send = belt => {
    const last = q[q.length - 1];
    if (belt.txt && last && last.txt) last.txt.push(...belt.txt); else q.push(belt.txt ? { txt: [...belt.txt] } : belt);
    flush();
  };
  async function flush() {
    if (busy || !q.length || !live) return;
    busy = true;
    const now = q.splice(0), to = ses;
    try { await CH.send('herm', 'herm-task', now.map(belt => ({ session: to, belt }))); } catch { toast('Not sent: the ship is unreachable', 'bad'); }
    busy = false; flush();
  }
  const type = s => s.replace(/\r\n?/g, '\n').split('\n').forEach((l, i) => { if (i) send({ ret: null }); const c = [...l.replace(/\t/g, '  ')].filter(x => x >= ' '); if (c.length) send({ txt: c }); });
  // phones don't send real key events, so work out what was typed from how the box changed
  const HOLD = '  '; let prev = HOLD;
  const reset = () => { ta.value = prev = HOLD; ta.setSelectionRange(2, 2); };
  ta.oninput = e => {
    const v = ta.value; let i = 0;
    while (i < v.length && i < prev.length && v[i] === prev[i]) i++;
    for (let n = [...prev.slice(i)].length; n > 0; n--) send({ bac: null });
    if (v.length > i) type(v.slice(i));
    prev = v;
    if (v.length < 2 || v.includes('\n') || (!e.isComposing && v.length > 40)) reset();
  };
  ta.onkeydown = e => {
    if (e.isComposing || e.keyCode === 229) return;
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    let b = null;
    if (mod && k.toLowerCase() === 'k') return; // the launcher
    if (mod && k.toLowerCase() === 'c' && !getSelection().isCollapsed) return;
    if (mod && k.toLowerCase() === 'v') return;
    if (e.ctrlKey && !e.altKey && /^[a-z]$/i.test(k)) b = ctl(k.toLowerCase());
    else if (e.altKey && !mod && /^[a-z.]$/i.test(k)) b = { mod: { mod: 'met', key: k.toLowerCase() } };
    else if (!mod && !e.altKey) b = k === 'Enter' ? { ret: null } : k === 'Backspace' ? { bac: null } : k === 'Delete' ? { del: null } : k === 'Tab' && !e.shiftKey ? ctl('i') : k.startsWith('Arrow') ? { aro: k[5].toLowerCase() } : k === 'Home' ? ctl('a') : k === 'End' ? ctl('e') : null;
    if (e.altKey && (k === 'ArrowLeft' || k === 'ArrowRight') && !e.shiftKey) b = { mod: { mod: 'met', key: k === 'ArrowLeft' ? 'b' : 'f' } };
    if (k === 'PageUp' || k === 'PageDown') { e.preventDefault(); scr.scrollBy(0, (k === 'PageUp' ? -1 : 1) * scr.clientHeight * .9); return; }
    if (b) { e.preventDefault(); reset(); send(b); scr.scrollTop = scr.scrollHeight; }
  };
  ta.onfocus = () => scr.classList.add('foc'); ta.onblur = () => scr.classList.remove('foc');
  scr.addEventListener('click', () => { if (getSelection().isCollapsed) ta.focus({ preventScroll: true }); });

  /* ---- sessions ---- */
  const fit = () => {
    if (!t || !live || ses === '') return; // main keeps the size of its own terminal
    const m = h('span', { class: 'tl', style: { position: 'absolute', visibility: 'hidden' } }, 'M'.repeat(50)); out.append(m);
    const r = m.getBoundingClientRect(); m.remove();
    if (!r.width || !scr.clientHeight) return;
    const W = clamp(Math.floor((scr.clientWidth - 16) / (r.width / 50)), 20, 400), H = clamp(Math.floor((scr.clientHeight - 8) / r.height), 4, 200);
    t.h = H;
    if (W === size[0] && H === size[1]) return;
    size = [W, H];
    CH.send('herm', 'herm-task', [{ session: ses, blew: { w: W, h: H } }]).catch(() => { });
  };
  async function open(name) {
    const my = ++turn;
    if (off) { off(); off = null; }
    ses = name; w.opts = { session: ses }; t = termFor(ses); live = false; size = [0, 0]; out.replaceChildren(); t.lines.forEach(l => { l.el = null; });
    clear(sel, icon('term'), label(ses)); state.textContent = 'connecting'; draw(true);
    try {
      const all = await scry('herm', '/sessions');
      if (gone || my !== turn) return;
      if (!all.includes(ses)) await CH.poke('herm', 'herm-task', { session: ses, open: { term: 'hood', apps: [{ who: S.vitals.ship, app: 'dojo' }] } });
      if (gone || my !== turn) return;
      off = CH.watch('herm', `/session/${ses}/view`, b => { if (state.textContent) state.textContent = ''; blitTo(t, b, fx); draw(); }, () => { live = false; state.textContent = 'session closed'; });
      live = true; fit(); flush(); if (!inMobile()) ta.focus();
    } catch (e) { if (my === turn) { state.textContent = 'could not open'; setTimeout(() => { if (!gone && my === turn) open(ses); }, 5000); } }
  }
  sel.onclick = async () => {
    const r = sel.getBoundingClientRect();
    let all = [ses]; try { all = await scry('herm', '/sessions'); } catch { }
    menu(r.left, r.bottom + 2, [
      ...[...new Set(['vantage', ...all])].sort().map(s => ({ label: label(s), icon: s === ses ? 'check' : 'term', on: () => open(s) })),
      { label: 'New session', icon: 'plus', on: () => { const n = window.prompt('Session name', 'dojo-' + (all.length + 1)); if (!n) return; if (!/^[a-z][a-z0-9-]*$/.test(n)) return toast('Lowercase letters, numbers and dashes', 'bad'); open(n); } },
      ses !== '' ? { label: 'End ' + ses, icon: 'x', on: async () => { const s = ses; if (off) { off(); off = null; } try { await CH.poke('herm', 'herm-task', { session: s, shut: null }); } catch { toast('Could not end it', 'bad'); } delete TERMS[s]; s === 'vantage' ? closeWin(w) : open('vantage'); } } : null,
    ].filter(Boolean), sel);
  };
  const ro = new ResizeObserver(debounce(() => { fit(); scr.scrollTop = scr.scrollHeight; }, 150)); ro.observe(scr);
  w.onOpts = o => { if (o.session != null && o.session !== ses) open(o.session); };
  reset(); open(ses);
  return () => { gone = true; ro.disconnect(); if (off) off(); };
};
