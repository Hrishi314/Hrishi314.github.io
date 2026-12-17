/* Shared helpers for the quant practice tools (speed arithmetic, 80 in 8). No modules, so it works from file:// too. */
(function () {
  'use strict';

  function h(tag, attrs, kids) {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    [].concat(kids == null ? [] : kids).flat().forEach((c) => {
      if (c == null || c === false) return;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    });
    return el;
  }

  function store(key, fallback) {
    return {
      load() {
        try { const v = JSON.parse(localStorage.getItem(key)); return v == null ? fallback() : v; }
        catch (e) { return fallback(); }
      },
      save(v) {
        try { localStorage.setItem(key, JSON.stringify(v)); return true; }
        catch (e) { return false; }
      },
    };
  }

  const fmtDate = (ts) => new Date(ts).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const fmtSec = (ms) => (ms / 1000).toFixed(ms < 10000 ? 2 : 1) + 's';
  const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };

  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type: type || 'application/json' }));
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function readJSONFile(input, cb) {
    const f = input.files && input.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { try { cb(null, JSON.parse(r.result)); } catch (e) { cb(e); } input.value = ''; };
    r.readAsText(f);
  }

  function niceMax(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
    return 10 * p;
  }

  /* One-series line chart: score per session, in session order.
     points: [{ y, tip }] — tip is the tooltip text. A single series, so no legend;
     the series name is the chart's title. Hover / tap shows a crosshair and tooltip. */
  function lineChart(container, points, opts) {
    opts = opts || {};
    container.textContent = '';
    if (!points.length) { container.append(h('p', { class: 'small muted empty' }, opts.empty || 'No sessions yet.')); return; }

    const W = 640, H = 220, L = 40, R = 16, T = 14, B = 26;
    const ys = points.map((p) => p.y);
    const span = Math.max(...ys, 1) - Math.min(0, ...ys);
    const step = niceMax(span / 4);
    const hi = Math.ceil(Math.max(...ys, 1) / step) * step;
    const lo2 = Math.floor(Math.min(0, ...ys) / step) * step;
    const x = (i) => points.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (points.length - 1);
    const y = (v) => T + ((hi - v) * (H - T - B)) / (hi - lo2);
    const NS = 'http://www.w3.org/2000/svg';
    const s = (tag, a) => { const el = document.createElementNS(NS, tag); for (const k in a) el.setAttribute(k, a[k]); return el; };

    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'trend-svg', role: 'img', 'aria-label': opts.label || 'Score by session' });
    for (let v = lo2; v <= hi + step / 1000; v += step) {
      svg.append(s('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: v === 0 ? 'trend-zero' : 'trend-grid' }));
      const t = s('text', { x: L - 8, y: y(v) + 4, class: 'trend-axis', 'text-anchor': 'end' });
      t.textContent = Math.round(v * 100) / 100;
      svg.append(t);
    }
    const xl = (i, anchor) => { const t = s('text', { x: x(i), y: H - 6, class: 'trend-axis', 'text-anchor': anchor }); t.textContent = '#' + (i + 1); svg.append(t); };
    xl(0, points.length === 1 ? 'middle' : 'start');
    if (points.length > 1) xl(points.length - 1, 'end');

    if (points.length > 1) svg.append(s('polyline', { points: points.map((p, i) => `${x(i)},${y(p.y)}`).join(' '), class: 'trend-line' }));
    if (points.length <= 40) points.forEach((p, i) => svg.append(s('circle', { cx: x(i), cy: y(p.y), r: 4, class: 'trend-dot' })));

    // direct labels: latest and best only
    const best = ys.indexOf(Math.max(...ys)), last = ys.length - 1;
    const lab = (i, txt) => {
      const t = s('text', { x: Math.min(Math.max(x(i), L + 20), W - R - 20), y: y(points[i].y) - 10, class: 'trend-label', 'text-anchor': 'middle' });
      t.textContent = txt; svg.append(t);
    };
    if (best !== last) lab(best, 'best ' + ys[best]);
    lab(last, (best === last ? 'best · ' : '') + ys[last]);

    const cross = s('line', { y1: T, y2: H - B, class: 'trend-cross', visibility: 'hidden' });
    const hot = s('circle', { r: 6, class: 'trend-hot', visibility: 'hidden' });
    svg.append(cross, hot);
    const tip = h('div', { class: 'trend-tip', hidden: true });
    const wrap = h('div', { class: 'trend-wrap' }, [svg, tip]);
    container.append(wrap);

    function show(evt) {
      const r = svg.getBoundingClientRect();
      const px = ((evt.clientX - r.left) / r.width) * W;
      let i = points.length === 1 ? 0 : Math.round(((px - L) / (W - L - R)) * (points.length - 1));
      i = Math.max(0, Math.min(points.length - 1, i));
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
      hot.setAttribute('cx', x(i)); hot.setAttribute('cy', y(points[i].y)); hot.setAttribute('visibility', 'visible');
      tip.textContent = ''; tip.append(h('strong', null, (opts.name || 'Session') + ' #' + (i + 1) + ': ' + points[i].y), h('div', null, points[i].tip));
      tip.hidden = false;
      const left = (x(i) / W) * r.width;
      tip.style.left = Math.min(Math.max(left, 90), r.width - 90) + 'px';
      tip.style.top = (y(points[i].y) / H) * r.height + 'px';
    }
    function hide() { cross.setAttribute('visibility', 'hidden'); hot.setAttribute('visibility', 'hidden'); tip.hidden = true; }
    svg.addEventListener('pointermove', show);
    svg.addEventListener('pointerdown', show);
    svg.addEventListener('pointerleave', hide);
  }

  window.Drill = { h, store, fmtDate, fmtSec, clock, rand, pick, shuffle, download, readJSONFile, lineChart };
})();
