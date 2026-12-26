/* Shared code for the Applications section: data access, formatting, the private store (tracker + imported plan),
   its GitHub sync, a sortable table and small SVG charts. Uses ../quant/drill.js (h, store, …) and ../quant/gh-sync.js. */
(function () {
  'use strict';
  const D = window.Drill, { h } = D;
  const QN = window.APPLY.qn, WB = window.APPLY.wb;
  const byId = new Map(QN.programs.map((p) => [p.id, p]));

  /* ---------- formatting ---------- */
  const SYM = { USD: '$', GBP: '£', CAD: 'C$', EUR: '€', CHF: 'CHF ', HKD: 'HK$', SGD: 'S$', AUD: 'A$', MYR: 'RM ', INR: '₹' };
  const isNum = (v) => typeof v === 'number' && isFinite(v);
  function inr(v) {
    if (!isNum(v)) return '—';
    const a = Math.abs(v), s = v < 0 ? '−' : '';
    if (a >= 1e7) return `${s}₹${(a / 1e7).toFixed(2)} Cr`;
    if (a >= 1e5) return `${s}₹${(a / 1e5).toFixed(1)} L`;
    return `${s}₹${Math.round(a).toLocaleString('en-IN')}`;
  }
  function money(v, cur, short) {
    if (!isNum(v)) return '—';
    cur = cur || 'USD';
    if (cur === 'INR') return inr(v);
    const a = Math.abs(v), s = v < 0 ? '−' : '';
    const body = short && a >= 10000 ? (a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : Math.round(a / 1000) + 'k') : Math.round(a).toLocaleString('en-US');
    return s + (SYM[cur] || cur + ' ') + body;
  }
  const pct = (v, d) => (isNum(v) ? (+v).toFixed(d || 0) + '%' : '—');
  const fix = (v, d) => (isNum(v) ? (+v).toFixed(d == null ? 1 : d) : '—');
  const int = (v) => (isNum(v) ? Math.round(v).toLocaleString('en-US') : '—');
  const toUSD = (v, cur) => (!isNum(v) ? null : cur === 'USD' ? v : WB.fx[cur] && WB.fx.USD ? (v * WB.fx[cur]) / WB.fx.USD : null);
  const REGION = { 'United States': 'us', 'UK & Europe': 'uk', Canada: 'ca', 'Asia & Australia': 'as', 'Rest of World': 'rw' };
  const regionCls = (r) => 'c-' + (REGION[r] || 'rw');
  const daysUntil = (iso) => { if (!iso) return null; const d = new Date(iso + 'T23:59:59'); return Math.ceil((d - Date.now()) / 864e5); };
  const fmtDay = (iso) => (iso ? new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const median = (a) => { const s = a.filter(isNum).sort((x, y) => x - y); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const quantile = (a, q) => { const s = a.filter(isNum).sort((x, y) => x - y); if (!s.length) return null; const i = (s.length - 1) * q, lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo]) * (i - lo); };
  function spearman(xs, ys) {
    const pairs = xs.map((x, i) => [x, ys[i]]).filter(([x, y]) => isNum(x) && isNum(y));
    const rank = (v) => { const s = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]); const r = new Array(v.length); let i = 0;
      while (i < s.length) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let k = i; k <= j; k++) r[s[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
    const n = pairs.length; if (n < 4) return { r: null, n };
    const rx = rank(pairs.map((p) => p[0])), ry = rank(pairs.map((p) => p[1]));
    const mx = (n + 1) / 2; let num = 0, dx = 0, dy = 0;
    for (let i = 0; i < n; i++) { num += (rx[i] - mx) * (ry[i] - mx); dx += (rx[i] - mx) ** 2; dy += (ry[i] - mx) ** 2; }
    return { r: num / Math.sqrt(dx * dy), n };
  }

  /* ---------- program helpers ---------- */
  const name = (p) => `${p.school} — ${p.program}`;
  const ABBR = [[/Massachusetts Institute of Technology/, 'MIT'], [/Carnegie Mellon University/, 'CMU'], [/Georgia Institute of Technology/, 'Georgia Tech'], [/New York University/, 'NYU'],
    [/University of California, Berkeley/, 'UC Berkeley'], [/University of California, Los Angeles/, 'UCLA'], [/University of California, San Diego/, 'UC San Diego'], [/University of California, Santa Barbara/, 'UCSB'],
    [/University of Southern California/, 'USC'], [/University of Chicago/, 'UChicago'], [/University of Toronto/, 'U Toronto'], [/University of Oxford/, 'Oxford'], [/University of Cambridge/, 'Cambridge'],
    [/London School of Economics.*/, 'LSE'], [/University College London/, 'UCL'], [/Imperial College( London)?/, 'Imperial'], [/North Carolina State University/, 'NC State'], [/Rensselaer Polytechnic Institute/, 'RPI'],
    [/Illinois Institute of Technology/, 'Illinois Tech'], [/Stevens Institute of Technology/, 'Stevens'], [/Worcester Polytechnic Institute/, 'WPI'], [/University of Illinois.*Urbana.*/, 'UIUC'],
    [/National University of Singapore/, 'NUS'], [/ETH Z.rich.*/, 'ETH Zurich'], [/Johns Hopkins University/, 'Johns Hopkins'], [/Princeton University/, 'Princeton'], [/Columbia University/, 'Columbia'], [/Cornell University/, 'Cornell']];
  // short, human label; the same school with several programs gets a program hint
  function short(p, withProg) {
    const pl = QN.places && QN.places[p.id];
    if (pl && pl.short) return pl.short;
    if (withProg) {
      const m = p.program.match(/\(([^)]+)\)/);
      const hint = m ? m[1] : p.program.replace(/[–-].*$/, '').split(/\s+/).filter((w) => /^[A-Z]/.test(w) && !/^(Master|Masters|MS|MSc|MA|MEng|MASc|Of|In|And)$/i.test(w)).map((w) => w[0]).join('');
      return short(p) + (hint ? ' ' + hint : '');
    }
    let sc = p.school;
    for (const [re, ab] of ABBR) if (re.test(sc)) { sc = ab; break; }
    if (sc === p.school) sc = sc.replace(/^University of /, 'U ').replace(/ University$| College$/, '').replace(/^The /, '').replace(/,.*$/, '');
    const siblings = QN.programs.filter((q) => q.school === p.school).length;
    if (siblings > 1) { const m = p.program.match(/\(([^)]+)\)/) || p.program.match(/(Courant|Tandon|Stern|Tepper|Booth|Kellogg|Rady|Anderson|Haas)/); sc += ' ' + (m ? m[1] : p.program.replace(/^(MS|MSc|Master|M\.?S\.?)( of| in)? /i, '').split(/ /).slice(0, 2).join(' ')); }
    return sc;
  }
  /* Self-reported tracker admit rate: admitted (accepted or enrolled) ÷ (admitted + rejected).
     Prefers the last three cycles when they hold 10+ decisions, else all cycles; falls back to the program page's totals. */
  const trackerRate = (p, scope) => {
    const k = p.trk || {};
    const pick = scope ? k[scope] : (k.recent && k.recent.decided >= 10 ? k.recent : k.all);
    const lbl = { recent: 'last 3 cycles', all: 'all cycles', current: 'this cycle' };
    if (pick && pick.decided >= 5) return { rate: (100 * pick.admitted) / pick.decided, n: pick.decided, scope: lbl[scope || (pick === k.recent ? 'recent' : 'all')] };
    if (scope) return null;
    const t = p.tracker || {}; const n = (t.accepted || 0) + (t.rejected || 0);
    return n >= 5 ? { rate: (100 * t.accepted) / n, n, scope: 'all cycles' } : null;
  };
  const salaryUSD = (p) => toUSD(p.base, p.salaryCur || 'USD');
  const tuitionUSD = (p) => toUSD(p.tuition, p.tuitionCur);
  function growth(series, years) {
    if (!series || series.length < 2) return null;
    const last = series[series.length - 1], first = series.find(([y]) => y >= last[0] - years) || series[0];
    if (!(first[1] > 0) || last[0] === first[0]) return null;
    return { cagr: (Math.pow(last[1] / first[1], 1 / (last[0] - first[0])) - 1) * 100, from: first, to: last };
  }
  const programURL = (id) => `programs.html#p=${id}`;

  /* ---------- private store: tracker records + imported plan + assumption overrides ---------- */
  const PRIV = D.store('apply-private-v1', () => ({ v: 1, records: [], deleted: [] }));
  let priv = PRIV.load();
  if (!Array.isArray(priv.records)) priv = { v: 1, records: [], deleted: [] };
  if (!Array.isArray(priv.deleted)) priv.deleted = [];
  const listeners = [];
  const emit = () => listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  const Sync = window.GHSync.make({
    key: 'apply-gh-v1', listName: 'records', requirePrivate: true, defaults: { owner: 'Hrishi314', repo: '', branch: 'main' },
    texts: {
      title: 'Private GitHub backup', noun: 'record', nouns: 'records',
      intro: 'Your tracker, your imported plan and your assumptions are committed to one JSON file in a private repository, so they follow you to other devices without ever touching the public website. File: ',
      where: 'Use a PRIVATE repository for this (for example a new empty repo called applications-private; no README needed, the first sync creates the file). Never point this at your public website repo: your admit-chance estimates, notes and tracker would become public. The page checks before every sync and refuses to write to a public repository.',
    },
  });
  const SPEC = {
    tool: 'applications', label: 'Applications', path: 'applications/tracker.json',
    getDb: () => ({ sessions: priv.records, deleted: priv.deleted }),
    setDb: (m) => { priv.records = m.sessions; priv.deleted = m.deleted; PRIV.save(priv); emit(); },
  };
  function save() { PRIV.save(priv); emit(); Sync.autoSync(SPEC); }
  function upsert(rec) {
    rec = Object.assign({}, rec, { updated: Date.now() });
    rec.ts = rec.ts || Date.now();
    const i = priv.records.findIndex((r) => r.id === rec.id);
    if (i >= 0) priv.records[i] = rec; else priv.records.push(rec);
    save();
    return rec;
  }
  // fixed-id records (the plan, the assumptions) are cleared rather than tombstoned, because a tombstone is permanent
  // and would also hide a later re-import of the same id after the next sync
  const FIXED = new Set(['plan', 'assumptions']);
  function remove(id) {
    if (FIXED.has(id)) { const cur = priv.records.find((r) => r.id === id); if (cur && cur.data != null) upsert(Object.assign({}, cur, { data: null })); return; }
    priv.records = priv.records.filter((r) => r.id !== id); priv.deleted = [...new Set(priv.deleted.concat(id))]; save();
  }
  const get = (id) => priv.records.find((r) => r.id === id) || null;
  const plan = () => { const r = get('plan'); return r && r.data ? r.data : null; };
  const apps = () => priv.records.filter((r) => r.kind === 'app');
  const settings = () => { const r = get('assumptions'); return (r && r.data) || {}; };
  const newId = (p) => (p || 'r') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function importPlan(data) {
    if (!data || data.kind !== 'apply-plan') throw new Error('That file is not a plan export (my-application-plan.json).');
    upsert({ id: 'plan', kind: 'plan', data });
  }
  function exportAll() { D.download('applications-private-backup.json', JSON.stringify({ kind: 'apply-backup', v: 1, records: priv.records, deleted: priv.deleted }, null, 1)); }
  function importAll(data) {
    if (data && data.kind === 'apply-plan') return importPlan(data);
    if (!data || data.kind !== 'apply-backup' || !Array.isArray(data.records)) throw new Error('That file is not an Applications backup.');
    const m = Sync.merge({ sessions: priv.records, deleted: priv.deleted }, { records: data.records, deleted: data.deleted || [] });
    priv.records = m.sessions; priv.deleted = m.deleted; save();
  }

  /* ---------- sub navigation ---------- */
  function subnav(active) {
    const el = document.getElementById('subnav');
    if (!el) return;
    const pages = [['index.html', 'My tracker'], ['programs.html', 'Programs'], ['insights.html', 'Insights'], ['costs.html', 'Costs, loan & ROI']];
    el.replaceChildren(...pages.map(([href, label]) => h('a', { class: 'chip' + (href === active ? ' is-active' : ''), href, 'aria-current': href === active ? 'page' : null }, label)));
  }

  /* ---------- sortable table ---------- */
  // cols: { label, get(row), fmt?(v,row), num?, title?, cls?, sortable? } ; opts: { sort: [colIndex, dir], rowAttrs?(row), empty }
  function table(el, cols, rows, opts) {
    opts = opts || {};
    let [sc, sd] = opts.sort || [null, 1];
    function draw() {
      const data = rows.slice();
      if (sc != null) {
        const g = cols[sc].sortGet || cols[sc].get;
        data.sort((a, b) => {
          const x = g(a), y = g(b);
          const nx = x == null || x === '' || (typeof x === 'number' && !isFinite(x)), ny = y == null || y === '' || (typeof y === 'number' && !isFinite(y));
          if (nx && ny) return 0; if (nx) return 1; if (ny) return -1;
          return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * sd;
        });
      }
      const thead = h('thead', null, h('tr', null, cols.map((c, i) => h('th', {
        class: (c.num ? 'num ' : '') + (c.sortable === false ? '' : 'sortable') + (i === sc ? (sd > 0 ? ' asc' : ' desc') : ''), title: c.title || null,
        'aria-sort': i === sc ? (sd > 0 ? 'ascending' : 'descending') : null,
        onclick: c.sortable === false ? null : () => { if (sc === i) sd = -sd; else { sc = i; sd = c.num ? -1 : 1; } draw(); },
      }, c.label))));
      const tbody = h('tbody', null, data.length ? data.map((r) => h('tr', opts.rowAttrs ? opts.rowAttrs(r) : null, cols.map((c) => {
        const v = c.get(r), out = c.fmt ? c.fmt(v, r) : v;
        return h('td', { class: (c.num ? 'num ' : '') + (c.cls || '') }, out == null || out === '' ? '—' : out);
      })))
        : h('tr', null, h('td', { colspan: cols.length, class: 'muted small' }, opts.empty || 'Nothing to show.')));
      el.replaceChildren(h('table', { class: 'log-table ap-table' + (opts.compact ? ' compact' : '') }, [thead, tbody]));
    }
    draw();
    return { redraw: (r) => { if (r) rows = r; draw(); } };
  }

  /* ---------- charts ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, a, txt) => { const e = document.createElementNS(NS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
  function niceStep(span, n) { const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))); for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw) return m * p; return 10 * p; }
  function ticks(lo, hi, n) { if (lo === hi) { lo -= 1; hi += 1; } const st = niceStep(hi - lo, n || 5); const a = Math.floor(lo / st) * st, b = Math.ceil(hi / st) * st; const t = []; for (let v = a; v <= b + st / 1e6; v += st) t.push(+v.toFixed(10)); return t; }
  function tipBox(wrap) { const t = h('div', { class: 'trend-tip', hidden: true }); wrap.append(t); return t; }
  function placeTip(tip, wrap, px, py, lines) {
    tip.replaceChildren(...lines.map((l, i) => i === 0 ? h('strong', null, l) : h('div', null, l)));
    tip.hidden = false;
    const w = wrap.getBoundingClientRect().width;
    tip.style.left = Math.min(Math.max(px, 100), w - 100) + 'px';
    tip.style.top = py + 'px';
  }
  function legend(groups) { return h('div', { class: 'ap-legend' }, groups.map(([cls, label]) => h('span', null, [h('i', { class: 'sw ' + cls }), label]))); }

  // pts: [{x, y, cls, label, tip:[lines], id}] ; o: {xLabel, yLabel, xFmt, yFmt, labels:Set(ids), legend:[[cls,label]], ref:'diag'|null, onClick, height}
  function scatter(el, pts, o) {
    o = o || {};
    el.textContent = '';
    pts = pts.filter((p) => isNum(p.x) && isNum(p.y));
    if (!pts.length) { el.append(h('p', { class: 'muted small' }, 'No data.')); return; }
    const W = 680, H = o.height || 380, L = 64, R = 18, T = 16, B = 46;
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const xt = ticks(o.xMin != null ? o.xMin : Math.min(...xs), o.xMax != null ? o.xMax : Math.max(...xs), 6);
    const yt = ticks(o.yMin != null ? o.yMin : Math.min(...ys), o.yMax != null ? o.yMax : Math.max(...ys), 5);
    const x0 = xt[0], x1 = xt[xt.length - 1], y0 = yt[0], y1 = yt[yt.length - 1];
    const X = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R), Y = (v) => T + ((y1 - v) / (y1 - y0)) * (H - T - B);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'trend-svg', role: 'img', 'aria-label': o.aria || `${o.yLabel} against ${o.xLabel}` });
    yt.forEach((v) => { svg.append(s('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'trend-grid' })); svg.append(s('text', { x: L - 8, y: Y(v) + 4, class: 'trend-axis', 'text-anchor': 'end' }, (o.yFmt || String)(v))); });
    xt.forEach((v) => svg.append(s('text', { x: X(v), y: H - B + 18, class: 'trend-axis', 'text-anchor': 'middle' }, (o.xFmt || String)(v))));
    svg.append(s('line', { x1: L, x2: W - R, y1: H - B, y2: H - B, class: 'trend-zero' }));
    svg.append(s('text', { x: (L + W - R) / 2, y: H - 6, class: 'trend-axis ap-axis-title', 'text-anchor': 'middle' }, o.xLabel || ''));
    svg.append(s('text', { x: 14, y: (T + H - B) / 2, class: 'trend-axis ap-axis-title', 'text-anchor': 'middle', transform: `rotate(-90 14 ${(T + H - B) / 2})` }, o.yLabel || ''));
    if (o.ref === 'diag') {
      const a = Math.max(x0, y0), b = Math.min(x1, y1);
      if (b > a) { svg.append(s('line', { x1: X(a), y1: Y(a), x2: X(b), y2: Y(b), class: 'ap-ref' })); svg.append(s('text', { x: X(b) - 4, y: Y(b) + 14, class: 'trend-axis', 'text-anchor': 'end' }, 'y = x')); }
    }
    if (o.refLine) { const [ax, ay, bx, by, lab] = o.refLine; svg.append(s('line', { x1: X(ax), y1: Y(ay), x2: X(bx), y2: Y(by), class: 'ap-ref' })); if (lab) svg.append(s('text', { x: X(bx) - 4, y: Y(by) - 6, class: 'trend-axis', 'text-anchor': 'end' }, lab)); }
    pts.forEach((p) => svg.append(s('circle', { cx: X(p.x), cy: Y(p.y), r: 5, class: 'ap-dot ' + (p.cls || 'c-us') + (p.hi ? ' is-hi' : '') })));
    // direct labels: try four positions around the dot, skip a label that would collide with one already placed or with a dot
    const placed = [];
    const hit = (b) => placed.some((q) => b.x < q.x + q.w && b.x + b.w > q.x && b.y < q.y + q.h && b.y + b.h > q.y) ||
      pts.some((q) => { const cx = X(q.x), cy = Y(q.y); return cx > b.x - 4 && cx < b.x + b.w + 4 && cy > b.y - 4 && cy < b.y + b.h + 4; });
    pts.filter((p) => o.labels && o.labels.has(p.id)).sort((a, b) => b.y - a.y).forEach((p) => {
      const cx = X(p.x), cy = Y(p.y), w = p.label.length * 6.6 + 4, hh = 14;
      const cand = [[cx + 8, cy - 18, 'start'], [cx - 8 - w, cy - 18, 'end'], [cx + 8, cy + 4, 'start'], [cx - 8 - w, cy + 4, 'end']];
      for (const [bx, by, anchor] of cand) {
        const b = { x: bx, y: by, w, h: hh };
        if (bx < L || bx + w > W - 2 || by < 0 || by + hh > H - B) continue;
        if (hit(b)) continue;
        placed.push(b);
        svg.append(s('text', { x: anchor === 'start' ? bx : bx + w, y: by + 11, class: 'trend-label', 'text-anchor': anchor }, p.label));
        break;
      }
    });
    const ring = s('circle', { r: 8, class: 'trend-hot', visibility: 'hidden' });
    svg.append(ring);
    const wrap = h('div', { class: 'trend-wrap' }, svg);
    const tip = tipBox(wrap);
    el.append(...(o.legend ? [legend(o.legend)] : []), wrap);
    let cur = null;
    svg.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W, py = ((e.clientY - r.top) / r.height) * H;
      let best = null, bd = 22 * 22;
      pts.forEach((p) => { const d = (X(p.x) - px) ** 2 + (Y(p.y) - py) ** 2; if (d < bd) { bd = d; best = p; } });
      cur = best;
      if (!best) { ring.setAttribute('visibility', 'hidden'); tip.hidden = true; svg.style.cursor = ''; return; }
      ring.setAttribute('cx', X(best.x)); ring.setAttribute('cy', Y(best.y)); ring.setAttribute('visibility', 'visible');
      svg.style.cursor = o.onClick ? 'pointer' : '';
      placeTip(tip, wrap, (X(best.x) / W) * r.width, (Y(best.y) / H) * r.height, best.tip || [best.label]);
    });
    svg.addEventListener('pointerleave', () => { ring.setAttribute('visibility', 'hidden'); tip.hidden = true; });
    if (o.onClick) svg.addEventListener('click', () => { if (cur) o.onClick(cur); });
  }

  // series: [{name, cls, points:[[x,y]]}] ; o: {yFmt, xFmt, yLabel, height, yMin}
  function lines(el, series, o) {
    o = o || {};
    el.textContent = '';
    series = series.filter((sr) => sr.points && sr.points.length);
    if (!series.length) { el.append(h('p', { class: 'muted small' }, 'No data.')); return; }
    const W = o.width || 680, H = o.height || 260, L = 58, R = 18, T = 14, B = 30;
    const all = series.flatMap((sr) => sr.points);
    const xsAll = [...new Set(all.map((p) => p[0]))].sort((a, b) => a - b);
    const xa = xsAll[0], xb = xsAll[xsAll.length - 1] === xa ? xa + 1 : xsAll[xsAll.length - 1];
    const yt = ticks(o.yMin != null ? Math.min(o.yMin, ...all.map((p) => p[1])) : Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1])), 4);
    const y0 = yt[0], y1 = yt[yt.length - 1];
    const X = (v) => L + ((v - xa) / (xb - xa)) * (W - L - R), Y = (v) => T + ((y1 - v) / (y1 - y0)) * (H - T - B);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'trend-svg', role: 'img', 'aria-label': o.aria || series.map((x) => x.name).join(', ') });
    yt.forEach((v) => { svg.append(s('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'trend-grid' })); svg.append(s('text', { x: L - 8, y: Y(v) + 4, class: 'trend-axis', 'text-anchor': 'end' }, (o.yFmt || String)(v))); });
    const step = Math.max(1, Math.ceil(xsAll.length / 8));
    xsAll.forEach((v, i) => { const last = i === xsAll.length - 1; if ((i % step === 0 && (last || X(xsAll[xsAll.length - 1]) - X(v) > 40)) || last) svg.append(s('text', { x: X(v), y: H - 10, class: 'trend-axis', 'text-anchor': 'middle' }, (o.xFmt || String)(v))); });
    series.forEach((sr) => {
      if (sr.points.length > 1) svg.append(s('polyline', { points: sr.points.map((p) => `${X(p[0])},${Y(p[1])}`).join(' '), class: 'ap-line ' + sr.cls }));
      if (sr.points.length <= 30) sr.points.forEach((p) => svg.append(s('circle', { cx: X(p[0]), cy: Y(p[1]), r: 3.5, class: 'ap-dot ' + sr.cls })));
    });
    const cross = s('line', { y1: T, y2: H - B, class: 'trend-cross', visibility: 'hidden' });
    svg.append(cross);
    const wrap = h('div', { class: 'trend-wrap' }, svg);
    const tip = tipBox(wrap);
    el.append(...(series.length > 1 ? [legend(series.map((sr) => [sr.cls, sr.name]))] : []), wrap);
    svg.addEventListener('pointermove', (e) => {
      const r = svg.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W;
      let xv = xsAll[0]; xsAll.forEach((v) => { if (Math.abs(X(v) - px) < Math.abs(X(xv) - px)) xv = v; });
      cross.setAttribute('x1', X(xv)); cross.setAttribute('x2', X(xv)); cross.setAttribute('visibility', 'visible');
      const rowsAt = series.map((sr) => { const p = sr.points.find((q) => q[0] === xv); return p ? `${sr.name}: ${(o.tipFmt || o.yFmt || String)(p[1])}` : null; }).filter(Boolean);
      placeTip(tip, wrap, (X(xv) / W) * r.width, (T / H) * r.height + 30, [(o.xFmt || String)(xv), ...rowsAt]);
    });
    svg.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); tip.hidden = true; });
  }

  // rows: [{label, value, cls?, text?, href?, title?}] ; horizontal bars in HTML
  function bars(el, rows, o) {
    o = o || {};
    const max = o.max || Math.max(...rows.map((r) => Math.abs(r.value || 0)), 1);
    el.replaceChildren(h('div', { class: 'ap-bars' }, rows.map((r) => h('div', { class: 'ap-bar-row', title: r.title || null }, [
      h('div', { class: 'ap-bar-label' }, r.href ? h('a', { href: r.href }, r.label) : r.label),
      h('div', { class: 'ap-bar-track' }, h('div', { class: 'ap-bar-fill ' + (r.cls || 'c-us'), style: `width:${Math.max(0, (Math.abs(r.value) / max) * 100)}%` })),
      h('div', { class: 'ap-bar-val' }, r.text != null ? r.text : (o.fmt || String)(r.value)),
    ]))));
  }

  // vertical histogram; bins: [{lo, hi, n, label}] or values + binning
  function hist(el, bins, o) {
    o = o || {};
    el.textContent = '';
    const W = o.width || 680, H = o.height || 220, L = 40, R = 12, T = 12, B = 34;
    const maxN = Math.max(...bins.map((b) => b.n), 1);
    const yt = ticks(0, maxN, 4);
    const Y = (v) => T + ((yt[yt.length - 1] - v) / yt[yt.length - 1]) * (H - T - B);
    const bw = (W - L - R) / bins.length;
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'trend-svg', role: 'img', 'aria-label': o.aria || 'Histogram' });
    yt.forEach((v) => { svg.append(s('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'trend-grid' })); svg.append(s('text', { x: L - 6, y: Y(v) + 4, class: 'trend-axis', 'text-anchor': 'end' }, v)); });
    const wrap = h('div', { class: 'trend-wrap' }, svg);
    const tip = tipBox(wrap);
    bins.forEach((b, i) => {
      const x = L + i * bw + 1, y = Y(b.n);
      const rect = s('rect', { x, y, width: Math.max(1, bw - 2), height: Math.max(0, H - B - y), rx: 3, class: 'ap-col ' + (b.cls || o.cls || 'c-us') });
      rect.addEventListener('pointerenter', () => { const r = svg.getBoundingClientRect(); placeTip(tip, wrap, ((x + bw / 2) / W) * r.width, (y / H) * r.height, [b.label, `${b.n} ${o.unit || 'entries'}`]); });
      rect.addEventListener('pointerleave', () => { tip.hidden = true; });
      svg.append(rect);
      if (bins.length <= 16 || i % Math.ceil(bins.length / 12) === 0) svg.append(s('text', { x: x + bw / 2, y: H - B + 16, class: 'trend-axis', 'text-anchor': 'middle' }, b.short || b.label));
    });
    svg.append(s('line', { x1: L, x2: W - R, y1: H - B, y2: H - B, class: 'trend-zero' }));
    if (o.xLabel) svg.append(s('text', { x: (L + W - R) / 2, y: H - 2, class: 'trend-axis ap-axis-title', 'text-anchor': 'middle' }, o.xLabel));
    el.append(wrap);
  }

  /* ---------- cost of attendance and expected loan, for any program ----------
     Cost assumptions (exchange rates, living costs, loan terms, own funds) default to the workbook and can be changed on
     the Costs page; the changes are kept in the private store, so every page uses the same numbers. */
  const strip = (o) => { const c = Object.assign({}, o); delete c.notes; return c; };
  const assumeDefaults = () => JSON.parse(JSON.stringify({
    fx: WB.fx, loan: { rate: WB.loan.rate, years: WB.loan.years, grace: WB.loan.grace }, ownFunds: 0,
    roi: strip(WB.roiParams), mp: strip(WB.masterParams), living: Object.fromEntries(WB.living.map((l) => [l.city, l.month])), cadCanada: 61.4,
  }));
  function assumptions() {
    const o = settings(), S = assumeDefaults();
    for (const g of ['fx', 'loan', 'roi', 'mp', 'living']) if (o[g]) Object.assign(S[g], o[g]);
    if (isNum(o.ownFunds)) S.ownFunds = o.ownFunds;
    else { const pl = plan(); if (pl && pl.loan && isNum(pl.loan.ownFunds)) S.ownFunds = pl.loan.ownFunds; }
    if (isNum(o.cadCanada)) S.cadCanada = o.cadCanada;
    return S;
  }
  const costCtx = (S) => ({ fx: S.fx, living: WB.living.map((l) => Object.assign({}, l, { month: S.living[l.city] })), tiers: WB.tiers, ownFunds: S.ownFunds });

  // QuantNet location -> the workbook's living-cost city
  const PLACE_CITY = {
    'Manhattan, NY': 'New York City', 'Brooklyn, NY': 'New York City', 'Boston, MA': 'Boston', 'Cambridge, MA': 'Boston', 'Berkeley, CA': 'Bay Area',
    'Los Angeles, CA': 'Los Angeles', 'Claremont, CA': 'Los Angeles', 'San Diego, CA': 'San Diego', 'Hoboken, NJ': 'Hoboken NJ', 'Seattle, WA': 'Seattle',
    'Princeton, NJ': 'Princeton NJ', 'Chicago, IL': 'Chicago', 'New Brunswick, NJ': 'New Brunswick / Newark NJ', 'Piscataway, NJ': 'New Brunswick / Newark NJ',
    'Ann Arbor, MI': 'Ann Arbor', 'Stony Brook, NY': 'Long Island NY', 'Pittsburgh, PA': 'Pittsburgh', 'Atlanta, GA': 'Atlanta', 'Baltimore, MD': 'Baltimore',
    'Raleigh, NC': 'Raleigh', 'Bethlehem, PA': 'Bethlehem PA', 'Champaign, IL': 'Urbana-Champaign', 'Minneapolis, MN': 'Minneapolis',
  };
  const SCHOOL_CITY = [
    [/^Columbia University$|^Baruch|^Fordham|^New York University$/, 'New York City'], [/^Stevens Institute/, 'Hoboken NJ'],
    [/^University of Southern California$/, 'Los Angeles'], [/^University of Chicago$/, 'Chicago'], [/^University of Illinois Urbana/, 'Urbana-Champaign'],
    [/^University of Michigan$/, 'Ann Arbor'], [/London|^Imperial College|^LSE$|Bayes/, 'London'], [/University of Toronto/, 'Toronto'],
    [/University of Waterloo/, 'Waterloo'], [/HEC Montr|McGill/, 'Montreal'], [/British Columbia/, 'Vancouver'],
  ];
  function cityOf(p) {
    const pl = (QN.places[p.id] || {}).place;
    if (pl && PLACE_CITY[pl]) return PLACE_CITY[pl];
    const m = SCHOOL_CITY.find(([re]) => re.test(p.school));
    return m ? m[1] : null;
  }
  const wbRanked = {};
  WB.ranked.forEach((r) => { if (r.qn != null && !wbRanked[r.qn]) wbRanked[r.qn] = r; });
  // typical program length by region, from the programs the workbook models (used for programs it doesn't)
  const typicalMonths = {};
  {
    const by = {};
    WB.ranked.forEach((r) => { const reg = r.qn != null && byId.get(r.qn) ? byId.get(r.qn).region : r.region; if (isNum(r.months)) (by[reg] = by[reg] || []).push(r.months); });
    for (const k in by) typicalMonths[k] = Math.round(median(by[k]));
  }
  /* Total cost (tuition + living over the program) and the expected education loan.
     Programs in the workbook use its Ranked_Programs and Funding_Loan sheets as they are (with the private scholarship
     estimate when the plan is loaded); others are estimated from QuantNet tuition and the workbook's living cost for the
     city, over the region's typical length. Returns null when there is no living cost or exchange rate to use. */
  function costOf(p, S, planData) {
    const C = window.ApplyCalc;
    S = S || assumptions();
    const ctx = costCtx(S);
    const r = wbRanked[p.id];
    let row, source, pl = null;
    if (r && isNum(r.tuition) && r.city && isNum(r.months)) {
      row = r; source = 'workbook';
      pl = planData && planData.ranked ? planData.ranked[r.key] || null : null;
    } else {
      const city = cityOf(p);
      const L = city && ctx.living.find((l) => l.city === city);
      if (!L || !isNum(p.tuition) || L.cur !== p.tuitionCur || !S.fx[L.cur]) return null;
      row = { tuition: p.tuition, cur: p.tuitionCur, city, months: typicalMonths[p.region] || 12 }; source = 'estimate';
    }
    const c = C.ranked(row, ctx, pl);
    if (!isNum(c.V)) return null;
    return {
      source, city: row.city, months: row.months, cur: row.cur, tuitionLocal: row.tuition, livingMonth: c.T,
      tuitionUSD: c.R, livingUSD: c.U, totalUSD: c.V, totalINR: c.AD, scholarshipINR: c.AH || 0, ownFunds: S.ownFunds || 0,
      loanINR: c.AJ, emi: C.loan(c.AJ, row.months, S.loan), private: !!pl, loanTerms: S.loan,
    };
  }

  function statTile(value, label, sub) { return h('div', { class: 'stat' }, [h('div', { class: 'stat-value' }, value), h('div', { class: 'stat-label' }, label), sub ? h('div', { class: 'stat-sub muted' }, sub) : null]); }

  window.AP = {
    QN, WB, byId, h, D, isNum, money, inr, pct, fix, int, toUSD, regionCls, REGION, daysUntil, fmtDay, median, quantile, spearman,
    name, short, trackerRate, salaryUSD, tuitionUSD, growth, programURL,
    assumeDefaults, assumptions, costCtx, costOf, cityOf, typicalMonths,
    store: { upsert, remove, get, plan, apps, settings, newId, importPlan, exportAll, importAll, onChange: (f) => listeners.push(f), sync: Sync, spec: SPEC },
    subnav, table, chart: { scatter, lines, bars, hist, legend }, statTile,
  };
})();
