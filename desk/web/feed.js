/* vantage feed: what the ship is printing, one line at a time in the header.
   there are two sources: the runtime's log stream (/~_~/slog, owner only) has
   crashes, builds and network trouble; dill's, through our agent, has what arvo
   and its apps say (commits, installs, |hi). kept in this page only, never saved. */
'use strict';
const FEED = { lines: [], es: null, live: false, wait: 1000, timer: null, drawn: 0, soon: null };
const FEED_MAX = 400;

const feedKey = s => s.replace(/[\d.]+/g, '#');
function feedAdd(text, kind) {
  text = String(text).replace(/\x1b\[[\d;]*[A-Za-z]/g, '').replace(/[\x00-\x08\x0b-\x1f]/g, '').trimEnd();
  if (!text.trim()) return;
  const last = FEED.lines[FEED.lines.length - 1], key = feedKey(text);
  // the same thing over and over (only its numbers differ) stays one line
  if (last && last.key === key) { last.n++; last.text = text; last.at = Date.now(); }
  else {
    FEED.lines.push({ text, key, n: 1, at: Date.now(), kind: kind || (/\b(fail(ed|ure)?|error|crash(ed)?|bail|nack)\b/i.test(text) ? 'warn' : '') });
    if (FEED.lines.length > FEED_MAX) FEED.lines.splice(0, FEED.lines.length - FEED_MAX);
  }
  // a burst (a stack trace) shows a few lines a second, ending on the newest
  if (!FEED.soon) FEED.soon = setTimeout(() => { FEED.soon = null; drawFeed(); }, Math.max(0, 250 - (Date.now() - FEED.drawn)));
}
function drawFeed() {
  if (held('feed', drawFeed)) return;
  FEED.drawn = Date.now();
  const l = FEED.lines[FEED.lines.length - 1];
  if (l) $$('.feed').forEach(e => clear(e, h('span', { class: 'fl ' + l.kind }, l.text.trim(), l.n > 1 ? h('i', null, ' ×' + l.n) : null)));
  emit('feed');
}

/* the stream holds a connection. browsers allow six per site on http/1.1 and every
   open app wants one, so there the feed gives its own up when things get crowded */
const feedOld = () => { const n = performance.getEntriesByType('navigation')[0]; return !!n && /^http\/1/.test(n.nextHopProtocol); };
const feedCrowded = () => feedOld() && [...WM.wins.values()].filter(w => w.kind === 'app').length > 2;
function feedStop() { clearTimeout(FEED.timer); FEED.timer = null; if (FEED.es) { FEED.es.close(); FEED.es = null; } FEED.live = false; }
function feedSync() {
  if (document.hidden || feedCrowded()) return feedStop();
  if (FEED.es || FEED.timer) return;
  const es = FEED.es = new EventSource('/~_~/slog', { withCredentials: true });
  es.onopen = () => { FEED.live = true; FEED.wait = 1000; emit('feed'); };
  es.onmessage = e => feedAdd(e.data);
  const t0 = Date.now(); // a proxy may cut a quiet stream now and then: that's no reason to back off
  es.onerror = () => { feedStop(); if (Date.now() - t0 > 20e3) FEED.wait = 1000; FEED.timer = setTimeout(() => { FEED.timer = null; feedSync(); }, FEED.wait); FEED.wait = Math.min(60e3, FEED.wait * 2); emit('feed'); };
}
function startFeed() {
  CH.watch('vantage', '/logs', t => String(t).split('\n').forEach(l => feedAdd(l)));
  feedSync();
  setInterval(feedSync, 5000);
  document.addEventListener('visibilitychange', feedSync);
}

function feedPanel(btn) {
  const list = h('div', { class: 'plist flog' }), dot = h('span', { class: 'dot' });
  const el = h('div', { class: 'pop', id: 'feedlog' },
    h('div', { class: 'ph' }, h('span', { class: 'lbl grow' }, 'Ship log'), dot,
      h('button', { class: 'wb', title: 'Terminal', onclick: () => { closePop(); openSys('terminal'); } }, icon('term'))),
    list);
  const draw = () => {
    dot.className = 'dot ' + (CH.live ? 'ok' : 'warn');
    if (list.childElementCount && list.scrollHeight - list.scrollTop - list.clientHeight > 30) return; // reading back: leave it still
    clear(list, FEED.lines.length ? FEED.lines.map(l => h('div', { class: 'fr ' + l.kind },
      h('span', { class: 't' }, fmtTime(new Date(l.at), undefined, true, S.L.prefs.h24)),
      h('span', { class: 'x' }, l.text, l.n > 1 ? h('i', null, ' ×' + l.n) : null))) : h('div', { class: 'empty' }, 'Quiet'));
    list.scrollTop = list.scrollHeight;
  };
  draw(); popUnder(btn, el); list.scrollTop = list.scrollHeight;
  const off = on('feed', () => { if (popEl === el) draw(); else off(); });
}
