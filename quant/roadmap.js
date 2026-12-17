/* Quant Research roadmap: progress storage and page rendering. No dependencies. (Not named quant.js: ad blockers block that filename.) */
(function () {
  const Q = window.QR;
  const STORE_KEY = 'quant-progress-v1';

  /* ---------- storage ---------- */
  const empty = () => ({ done: {}, starts: {} });
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && typeof s === 'object') return { done: s.done || {}, starts: s.starts || {} };
    } catch (e) { /* ignore */ }
    return empty();
  }
  let state = load();
  const save = () => localStorage.setItem(STORE_KEY, JSON.stringify(state));
  const taskId = (planId, i, j) => `${planId}:${i + 1}:${j + 1}`;

  /* ---------- dates ---------- */
  const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return d; };
  const fmt = (d) => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const dayDiff = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
  const span = (plan) => (plan.unit === 'Day' ? 1 : 7);

  function currentIndex(plan) {
    const start = state.starts[plan.id];
    if (!start) return null;
    const k = Math.floor(dayDiff(start, todayISO()) / span(plan));
    return k >= 0 && k < plan.items.length ? k : null;
  }

  /* ---------- DOM helper ---------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) {
      if (kid === null || kid === undefined || kid === false) continue;
      el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  const trackOf = (id) => Q.tracks.find((t) => t.id === id);
  const trackTag = (id) => h('span', { class: `track track-${id}` }, trackOf(id).short);
  function progressBar(done, total, label) {
    const pct = total ? Math.round((done / total) * 100) : 0;
    return h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(done), 'aria-label': label || 'Progress' },
      h('div', { class: 'progress-fill', style: `width:${pct}%` }));
  }
  function resLink(key) {
    const r = Q.resources[key];
    if (!r) return null;
    const label = r.short || r.title;
    if (r.local) return h('a', { class: `res res-${r.kind}`, href: r.url, title: r.title }, label, ' →');
    return r.url
      ? h('a', { class: `res res-${r.kind}`, href: r.url, target: '_blank', rel: 'noopener', title: r.title }, label, ' ↗')
      : h('span', { class: `res res-${r.kind}`, title: r.title }, label);
  }
  function planStats(plan) {
    let total = 0, done = 0;
    plan.items.forEach((it, i) => it.tasks.forEach((_, j) => { total++; if (state.done[taskId(plan.id, i, j)]) done++; }));
    return { total, done };
  }

  /* ---------- hub ---------- */
  function renderHub() {
    const grid = document.getElementById('plan-grid');
    grid.append(...Q.plans.map((plan) => {
      const { total, done } = planStats(plan);
      const k = currentIndex(plan);
      const start = state.starts[plan.id];
      const status = !start ? 'Not started' : k === null ? (dayDiff(start, todayISO()) < 0 ? `Starts ${fmt(parseISO(start))}` : 'Plan period over') : `${plan.unit} ${k + 1} of ${plan.count}`;
      const byTrack = {};
      plan.items.forEach((it) => it.tasks.forEach(([t]) => { byTrack[t] = (byTrack[t] || 0) + 1; }));
      const cppShare = Math.round(((byTrack.cpp || 0) / total) * 100);
      return h('a', { class: 'card plan-card', href: `plan.html?p=${plan.id}` },
        h('div', { class: 'plan-days' }, h('span', { class: 'plan-num' }, plan.id === '30d' ? '30' : plan.id === '2m' ? '2' : '6'), h('span', { class: 'muted' }, plan.id === '30d' ? 'days' : 'months')),
        h('h3', {}, plan.name),
        h('p', {}, plan.blurb),
        h('ul', { class: 'plan-facts' },
          h('li', {}, `${plan.count} ${plan.unit.toLowerCase()}s · ${total} tasks · ${plan.hours}`),
          h('li', {}, `${cppShare}% of tasks are C++`)),
        h('div', { class: 'plan-progress' }, progressBar(done, total, `${plan.name} progress`), h('span', { class: 'muted small' }, `${done}/${total} done · ${status}`)));
    }));

    const tm = document.getElementById('track-map');
    tm.append(...Q.tracks.map((t) => {
      const counts = Q.plans.map((p) => p.items.reduce((s, it) => s + it.tasks.filter(([x]) => x === t.id).length, 0));
      return h('div', { class: 'weak-row' },
        h('div', { class: 'weak-head' }, h('strong', {}, trackTag(t.id), ' ', t.name)),
        h('p', { class: 'small' }, TRACK_WHY[t.id]),
        h('div', { class: 'small muted' }, `Tasks: ${counts[0]} (30 days) · ${counts[1]} (2 months) · ${counts[2]} (6 months)`));
    }));

    const lib = document.getElementById('library');
    lib.append(...Q.tracks.map((t) => {
      const rs = Object.values(Q.resources).filter((r) => r.track === t.id);
      if (!rs.length) return null;
      return h('div', { class: 'surface lib-group' },
        h('h3', {}, t.name),
        h('ul', { class: 'lib-list' }, rs.map((r) => h('li', {},
          r.local ? h('a', { href: r.url }, r.title, ' →') : r.url ? h('a', { href: r.url, target: '_blank', rel: 'noopener' }, r.title, ' ↗') : h('span', {}, r.title),
          ' ', h('span', { class: `kind kind-${r.kind}` }, r.kind === 'free' ? 'Free' : r.kind === 'paid' ? 'Paid' : 'Book')))));
    }));

    wireBackup();
  }

  const TRACK_WHY = {
    prob: 'The single most tested area in QR interviews: expectation tricks, conditioning, Markov chains, brainteasers.',
    stats: 'Regression, inference, multiple testing and time series: the language of every research discussion.',
    math: 'Eigenvalues, SVD, PCA and convex optimisation underlie risk models and portfolio construction.',
    sto: "Itô calculus, Black–Scholes and risk-neutral pricing. Essential for options desks; asked at most QR interviews.",
    ml: 'Modern alpha research is applied ML, done carefully: leakage, purged CV and backtest overfitting.',
    cpp: 'You already know Python well, so C++ is the main gap. It is needed for pricing libraries, low-latency code and C++ interview rounds.',
    py: 'Research projects on real data are what you discuss in interviews. They show judgement, not just knowledge.',
    mkt: 'Order books, market making and execution: what the data actually is and how strategies make money.',
    intv: 'Timed practice, mental math, market-making games and mocks turn knowledge into interview performance.',
  };

  function wireBackup() {
    const exp = document.getElementById('export-progress');
    const imp = document.getElementById('import-progress');
    const reset = document.getElementById('reset-progress');
    const msg = document.getElementById('backup-msg');
    exp && exp.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = h('a', { href: URL.createObjectURL(blob), download: `quant-progress-${todayISO()}.json` });
      document.body.append(a); a.click(); a.remove();
    });
    imp && imp.addEventListener('change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        const s = JSON.parse(await file.text());
        if (!s || typeof s.done !== 'object') throw new Error('bad');
        state = { done: s.done || {}, starts: s.starts || {} }; save(); location.reload();
      } catch (err) { if (msg) { msg.textContent = 'That file is not a roadmap progress backup.'; msg.hidden = false; } }
    });
    reset && reset.addEventListener('click', () => {
      if (reset.dataset.armed) { state = empty(); save(); location.reload(); return; }
      reset.dataset.armed = '1'; reset.textContent = 'Click again to erase all progress';
      setTimeout(() => { delete reset.dataset.armed; reset.textContent = 'Reset progress'; }, 4000);
    });
  }

  /* ---------- plan page ---------- */
  function renderPlanPage() {
    const pid = new URLSearchParams(location.search).get('p');
    const plan = Q.plans.find((p) => p.id === pid) || Q.plans[0];
    document.title = `${plan.name} — Quant Research Roadmap`;

    document.getElementById('plan-switch').append(...Q.plans.map((p) => h('a', { class: `chip${p.id === plan.id ? ' is-active' : ''}`, href: `plan.html?p=${p.id}`, 'aria-current': p.id === plan.id ? 'page' : null }, p.name)));
    document.getElementById('plan-title').textContent = plan.name;
    document.getElementById('plan-blurb').textContent = `${plan.blurb} ${plan.count} ${plan.unit.toLowerCase()}s, ${plan.hours}.`;

    // Daily routine
    document.getElementById('routine').append(h('ul', { class: 'routine-list' }, Q.routine.map(([t, text, rs]) =>
      h('li', {}, trackTag(t), h('span', {}, text), rs.map(resLink),
        /DSA plan/.test(text) ? h('a', { class: 'res res-free', href: '../dsa/index.html' }, 'DSA plans →') : null))));

    const startInput = document.getElementById('start-date');
    startInput.value = state.starts[plan.id] || '';
    startInput.addEventListener('change', () => { if (startInput.value) state.starts[plan.id] = startInput.value; else delete state.starts[plan.id]; save(); draw(); });
    document.getElementById('start-today').addEventListener('click', () => { state.starts[plan.id] = todayISO(); startInput.value = todayISO(); save(); draw(); });

    // Filters
    let trackFilter = 'all', statusFilter = 'all';
    const tf = document.getElementById('track-filter');
    const mkChip = (id, label) => h('button', { class: `chip${id === 'all' ? ' is-active' : ''}`, type: 'button', 'data-track': id, onclick: (e) => {
      trackFilter = id; tf.querySelectorAll('.chip').forEach((c) => c.classList.toggle('is-active', c === e.currentTarget)); draw();
    } }, label);
    const usedTracks = Q.tracks.filter((t) => plan.items.some((it) => it.tasks.some(([x]) => x === t.id)));
    tf.append(mkChip('all', 'All tracks'), ...usedTracks.map((t) => mkChip(t.id, t.short)));
    document.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', () => {
      statusFilter = b.dataset.status; document.querySelectorAll('[data-status]').forEach((x) => x.classList.toggle('is-active', x === b)); draw();
    }));

    const openState = {};

    function draw() {
      const { total, done } = planStats(plan);
      document.getElementById('plan-summary').replaceChildren(
        h('div', { class: 'summary-top' }, h('strong', {}, `${done} of ${total} tasks done`), h('span', { class: 'muted' }, `${Math.round((done / total) * 100)}%`)),
        progressBar(done, total, 'Plan progress'));

      document.getElementById('track-progress').replaceChildren(...usedTracks.map((t) => {
        let n = 0, d = 0;
        plan.items.forEach((it, i) => it.tasks.forEach(([x], j) => { if (x === t.id) { n++; if (state.done[taskId(plan.id, i, j)]) d++; } }));
        return h('div', { class: 'topic-row' }, h('div', { class: 'weak-head' }, h('span', {}, trackTag(t.id), ' ', t.name), h('span', { class: 'muted small' }, `${d}/${n}`)), progressBar(d, n, `${t.name} progress`));
      }));

      const cur = currentIndex(plan);
      const jump = document.getElementById('jump-current');
      jump.hidden = cur === null;
      jump.textContent = plan.unit === 'Day' ? 'Jump to today' : 'Jump to this week';
      jump.onclick = () => { const el = document.getElementById(`item-${cur + 1}`); if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };

      const firstOpen = cur !== null ? cur : plan.items.findIndex((it, i) => it.tasks.some((_, j) => !state.done[taskId(plan.id, i, j)]));
      const list = document.getElementById('item-list');
      const out = [];
      let lastPhase = -1;
      plan.items.forEach((it, i) => {
        const rows = it.tasks.map((t, j) => ({ t, j, id: taskId(plan.id, i, j) })).filter(({ t }) => trackFilter === 'all' || t[0] === trackFilter);
        const dn = it.tasks.filter((_, j) => state.done[taskId(plan.id, i, j)]).length;
        const complete = dn === it.tasks.length;
        if (!rows.length) return;
        if (statusFilter === 'remaining' && complete) return;
        if (it.phase !== lastPhase) { out.push(h('h3', { class: 'phase-head' }, plan.phases[it.phase])); lastPhase = it.phase; }
        out.push(itemCard(it, i, rows, dn, complete, i === cur, openState[i] ?? i === firstOpen));
      });
      list.replaceChildren(...(out.length ? out : [h('p', { class: 'muted empty' }, 'Nothing left here. Every task matching this filter is done.')]));
    }

    function itemCard(it, i, rows, dn, complete, isCurrent, open) {
      const start = state.starts[plan.id];
      let dateLabel = null;
      if (start) {
        const a = addDays(start, i * span(plan));
        dateLabel = plan.unit === 'Day' ? a.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) : `${fmt(a)} – ${fmt(addDays(start, i * 7 + 6))}`;
      }
      const det = h('details', { class: `day${complete ? ' is-complete' : ''}${isCurrent ? ' is-today' : ''}`, id: `item-${i + 1}`, open: open || null });
      det.addEventListener('toggle', () => { openState[i] = det.open; });
      det.append(h('summary', {},
        h('span', { class: 'day-n' }, `${plan.unit} ${i + 1}`),
        dateLabel && h('span', { class: 'day-date muted' }, dateLabel),
        isCurrent && h('span', { class: 'today-badge' }, plan.unit === 'Day' ? 'Today' : 'This week'),
        h('span', { class: 'day-kind' }, it.title),
        h('span', { class: 'day-count muted' }, complete ? 'Done' : `${dn}/${it.tasks.length}`)));
      det.append(h('div', { class: 'day-body' }, h('ul', { class: 'task-list' }, rows.map(({ t, id }) => {
        const [track, text, rs] = t;
        const isDone = !!state.done[id];
        const cbId = `cb-${id.replace(/:/g, '-')}`;
        return h('li', { class: `task${isDone ? ' is-done' : ''}` },
          h('input', { type: 'checkbox', id: cbId, checked: isDone || null, onchange: (e) => { if (e.target.checked) state.done[id] = todayISO(); else delete state.done[id]; save(); draw(); } }),
          h('div', { class: 'task-main' },
            h('label', { for: cbId, class: 'task-text' }, text),
            h('div', { class: 'task-meta' }, trackTag(track), (rs || []).map(resLink))));
      }))));
      return det;
    }

    draw();
  }

  window.QRApp = { renderHub, renderPlanPage };
})();
