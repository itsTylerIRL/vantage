/* For widget pages: load it as /apps/vantage/widget.js. See docs/WIDGETS.md
     vantage.open('/apps/mine/thing')  open your app in a Vantage window
     vantage.on('refresh', fn)         the user pulled to refresh
     vantage.on('theme', fn)           the accent or light/dark mode changed (CSS variables are already set; e.light)
   It also sizes the widget to fit the page. Opened outside Vantage, it does nothing harmful. */
'use strict';
(() => {
  const inside = window.parent !== window, fns = {};
  const send = m => { if (inside) window.parent.postMessage(m, location.origin); };
  addEventListener('message', e => {
    if (e.source !== window.parent || e.origin !== location.origin || !e.data || !e.data.vantage) return;
    if (e.data.vantage === 'theme') document.documentElement.classList.toggle('light', !!e.data.light);
    if (e.data.vantage === 'theme') for (const k in e.data.vars) document.documentElement.style.setProperty(k, e.data.vars[k]);
    (fns[e.data.vantage] || []).forEach(f => f(e.data));
  });
  window.vantage = {
    inside,
    on(ev, f) { (fns[ev] = fns[ev] || []).push(f); },
    open(path) { if (inside) send({ vantage: 'open', path }); else location.href = path; },
  };
  let last = 0;
  const fit = () => { const h = Math.ceil(document.body.getBoundingClientRect().height); if (h && h !== last) { last = h; send({ vantage: 'height', height: h }); } };
  const start = () => { send({ vantage: 'hello' }); new ResizeObserver(fit).observe(document.body); fit(); };
  document.body ? start() : addEventListener('DOMContentLoaded', start);
})();
