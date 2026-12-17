/* DSA practice: plan builder, progress storage and page rendering. No dependencies. */
(function () {
  const D = window.DSA;
  const STORE_KEY = 'dsa-progress-v1';
  const DIFF_ORDER = { Easy: 0, Medium: 1, Hard: 2 };
  const LC = (slug) => `https://leetcode.com/problems/${slug}/`;

  /* ---------- storage ---------- */
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && typeof s === 'object') return { done: s.done || {}, flag: s.flag || {}, starts: s.starts || {}, reviewed: s.reviewed || {} };
    } catch (e) { /* ignore */ }
    return { done: {}, flag: {}, starts: {}, reviewed: {} };
  }
  let state = load();
  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }

  /* ---------- dates ---------- */
  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return d; };
  const fmt = (d) => d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const dayDiff = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);

  /* ---------- plan builder ---------- */
  function buildPlan(days) {
    const meta = D.plans.find((p) => p.days === days);
    if (!meta) return null;
    const probs = D.problems
      .filter((p) => p.tier <= meta.maxTier)
      .sort((a, b) => a.topicIndex - b.topicIndex || DIFF_ORDER[a.diff] - DIFF_ORDER[b.diff] || a.tier - b.tier);

    // Special days: last day is always a mock OA; every 7th day alternates review+contest / mock OA.
    const kinds = [];
    for (let d = 1; d <= days; d++) {
      if (d === days) kinds.push('mock');
      else if (d % 7 === 0) kinds.push((d / 7) % 2 === 1 ? 'review' : 'mock');
      else kinds.push('study');
    }
    const studyCount = kinds.filter((k) => k === 'study').length;
    let si = 0, mi = 0;
    const out = kinds.map((kind, i) => {
      const day = { n: i + 1, kind, problems: [] };
      if (kind === 'study') {
        const a = Math.floor((si * probs.length) / studyCount);
        const b = Math.floor(((si + 1) * probs.length) / studyCount);
        day.problems = probs.slice(a, b);
        si++;
      } else if (kind === 'mock') {
        day.problems = D.mocks[mi % D.mocks.length].map(([slug, title, diff]) => ({ slug, title, diff, note: '', topicName: 'Mock OA' }));
        day.mockNo = mi + 1;
        mi++;
      }
      day.topics = [...new Set(day.problems.map((p) => p.topicName))];
      return day;
    });
    return { meta, days: out, problems: probs, mockCount: mi, reviewCount: kinds.filter((k) => k === 'review').length };
  }

  /* ---------- tiny DOM helper ---------- */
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

  const diffPill = (diff) => h('span', { class: `diff diff-${diff.toLowerCase()}` }, diff);
  const noteTag = (note) =>
    note === 'attempt' ? h('span', { class: 'note note-attempt', title: 'You attempted this on LeetCode and it was not accepted' }, 'Unsolved attempt')
    : note === 'resolve' ? h('span', { class: 'note note-resolve', title: 'Already solved once. Re-solve from memory in under 20 minutes' }, 'Re-solve')
    : null;

  function progressBar(done, total, label) {
    const pct = total ? Math.round((done / total) * 100) : 0;
    return h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(done), 'aria-label': label || 'Progress' },
      h('div', { class: 'progress-fill', style: `width:${pct}%` }));
  }

  /* ---------- hub page ---------- */
  function renderHub() {
    const P = D.profile;
    const stats = document.getElementById('profile-stats');
    if (stats) {
      const items = [
        [P.solved.all, 'problems solved', `${P.solved.easy} Easy · ${P.solved.medium} Medium · ${P.solved.hard} Hard`],
        [`${P.acceptance.medium}%`, 'Medium acceptance', `Easy ${P.acceptance.easy}% · Hard ${P.acceptance.hard}%`],
        [P.attemptedUnsolved, 'attempted, not solved', 'Most are in this practice list'],
        [P.contests, 'rated contests', 'Timed practice is built into every plan'],
      ];
      stats.append(...items.map(([v, l, s]) => h('div', { class: 'stat' }, h('div', { class: 'stat-value' }, v), h('div', { class: 'stat-label' }, l), h('div', { class: 'stat-sub muted' }, s))));
    }

    const weak = document.getElementById('weak-areas');
    if (weak) {
      weak.append(...D.topics.map((t) => {
        const ps = D.problems.filter((p) => p.topic === t.id);
        const done = ps.filter((p) => state.done[p.slug]).length;
        return h('div', { class: 'weak-row' },
          h('div', { class: 'weak-head' }, h('strong', {}, t.name), h('span', { class: 'muted small' }, `${done}/${ps.length}`)),
          h('p', { class: 'small' }, t.why),
          progressBar(done, ps.length, `${t.name} progress`));
      }));
    }

    const grid = document.getElementById('plan-grid');
    if (grid) {
      grid.append(...D.plans.map((meta) => {
        const plan = buildPlan(meta.days);
        const all = plan.days.flatMap((d) => d.problems);
        const done = all.filter((p) => state.done[p.slug]).length;
        const start = state.starts[meta.days];
        const perDay = (plan.problems.length / plan.days.filter((d) => d.kind === 'study').length).toFixed(1);
        const status = start
          ? (() => { const k = dayDiff(start, todayISO()) + 1; return k < 1 ? `Starts ${fmt(parseISO(start))}` : k > meta.days ? 'Plan period over' : `Day ${k} of ${meta.days}`; })()
          : 'Not started';
        return h('a', { class: 'card plan-card', href: `plan.html?days=${meta.days}` },
          h('div', { class: 'plan-days' }, h('span', { class: 'plan-num' }, meta.days), h('span', { class: 'muted' }, 'days')),
          h('h3', {}, meta.name),
          h('p', {}, meta.blurb),
          h('ul', { class: 'plan-facts' },
            h('li', {}, `${plan.problems.length} topic problems · about ${perDay}/day`),
            h('li', {}, `${plan.mockCount} timed mock OA${plan.mockCount > 1 ? 's' : ''}${plan.reviewCount ? ` · ${plan.reviewCount} review day${plan.reviewCount > 1 ? 's' : ''}` : ''}`)),
          h('div', { class: 'plan-progress' }, progressBar(done, all.length, `${meta.name} plan progress`), h('span', { class: 'muted small' }, `${done}/${all.length} done · ${status}`)));
      }));
    }

    wireBackup();
  }

  function wireBackup() {
    const exp = document.getElementById('export-progress');
    const imp = document.getElementById('import-progress');
    const reset = document.getElementById('reset-progress');
    if (exp) exp.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = h('a', { href: URL.createObjectURL(blob), download: `dsa-progress-${todayISO()}.json` });
      document.body.append(a); a.click(); a.remove();
    });
    if (imp) imp.addEventListener('change', async (e) => {
      const file = e.target.files[0]; if (!file) return;
      try {
        const s = JSON.parse(await file.text());
        if (!s || typeof s !== 'object' || typeof s.done !== 'object') throw new Error('bad file');
        state = { done: s.done || {}, flag: s.flag || {}, starts: s.starts || {}, reviewed: s.reviewed || {} };
        save(); location.reload();
      } catch (err) { alertInline('That file is not a progress backup from this page.'); }
    });
    if (reset) reset.addEventListener('click', () => {
      if (reset.dataset.armed) { state = { done: {}, flag: {}, starts: {}, reviewed: {} }; save(); location.reload(); return; }
      reset.dataset.armed = '1'; reset.textContent = 'Click again to erase all progress';
      setTimeout(() => { delete reset.dataset.armed; reset.textContent = 'Reset progress'; }, 4000);
    });
  }
  function alertInline(msg) {
    const box = document.getElementById('backup-msg');
    if (box) { box.textContent = msg; box.hidden = false; }
  }

  /* ---------- plan page ---------- */
  function renderPlanPage() {
    const days = Number(new URLSearchParams(location.search).get('days')) || 30;
    const plan = buildPlan(days) || buildPlan(30);
    const { meta } = plan;
    document.title = `DSA ${meta.days}-day plan — Hrishikesh S`;

    // Plan switcher
    const sw = document.getElementById('plan-switch');
    sw.append(...D.plans.map((p) => h('a', { class: `chip${p.days === meta.days ? ' is-active' : ''}`, href: `plan.html?days=${p.days}`, 'aria-current': p.days === meta.days ? 'page' : null }, `${p.days} days`)));

    document.getElementById('plan-title').textContent = `${meta.days}-day ${meta.name} plan`;
    document.getElementById('plan-blurb').textContent = meta.blurb;

    const startInput = document.getElementById('start-date');
    const startBtn = document.getElementById('start-today');
    startInput.value = state.starts[meta.days] || '';
    startInput.addEventListener('change', () => {
      if (startInput.value) state.starts[meta.days] = startInput.value; else delete state.starts[meta.days];
      save(); draw();
    });
    startBtn.addEventListener('click', () => { state.starts[meta.days] = todayISO(); startInput.value = todayISO(); save(); draw(); });

    let filter = 'all';
    document.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => {
      filter = b.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach((x) => x.classList.toggle('is-active', x === b));
      draw();
    }));

    const openState = {};

    function currentDayIndex() {
      const start = state.starts[meta.days];
      if (!start) return null;
      const k = dayDiff(start, todayISO()) + 1;
      return k >= 1 && k <= meta.days ? k : null;
    }

    function draw() {
      const all = plan.days.flatMap((d) => d.problems);
      const done = all.filter((p) => state.done[p.slug]).length;
      const summary = document.getElementById('plan-summary');
      summary.replaceChildren(
        h('div', { class: 'summary-top' }, h('strong', {}, `${done} of ${all.length} problems done`), h('span', { class: 'muted' }, `${Math.round((done / all.length) * 100)}%`)),
        progressBar(done, all.length, 'Plan progress'));

      // Topic progress
      const tp = document.getElementById('topic-progress');
      const topicIds = [...new Set(plan.problems.map((p) => p.topic))];
      tp.replaceChildren(...topicIds.map((id) => {
        const t = D.topics.find((x) => x.id === id);
        const ps = plan.problems.filter((p) => p.topic === id);
        const dn = ps.filter((p) => state.done[p.slug]).length;
        return h('div', { class: 'topic-row' },
          h('div', { class: 'weak-head' }, h('a', { href: `patterns.html#${id}` }, t.name), h('span', { class: 'muted small' }, `${dn}/${ps.length}`)),
          progressBar(dn, ps.length, `${t.name} progress`));
      }));

      const today = currentDayIndex();
      const todayBtn = document.getElementById('jump-today');
      todayBtn.hidden = !today;
      todayBtn.onclick = () => { const el = document.getElementById(`day-${today}`); if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } };

      const list = document.getElementById('day-list');
      const firstOpen = today || (plan.days.find((d) => d.problems.some((p) => !state.done[p.slug])) || plan.days[0]).n;
      const seenTopics = new Set();
      const cards = [];
      plan.days.forEach((day) => {
        const newTopics = day.kind === 'study' ? day.topics.filter((t) => !seenTopics.has(t)) : [];
        newTopics.forEach((t) => seenTopics.add(t));
        let probs = day.problems;
        if (day.kind === 'review') probs = reviewItems(plan, day.n);
        const dn = probs.filter((p) => state.done[p.slug]).length;
        const complete = day.kind === 'review' ? false : probs.length > 0 && dn === probs.length;
        if (filter === 'remaining' && complete) return;
        if (filter === 'flagged' && !probs.some((p) => state.flag[p.slug])) return;
        cards.push(dayCard(day, probs, dn, complete, newTopics, day.n === today, openState[day.n] ?? day.n === firstOpen));
      });
      list.replaceChildren(...(cards.length ? cards : [h('p', { class: 'muted empty' }, filter === 'flagged' ? 'No flagged problems yet. Flag a problem when you needed a hint, and it comes back on review days.' : 'Every day in this plan is complete. Well done!')]));
    }

    function reviewItems(plan, n) {
      // Flagged problems from the 6 days before this review day; if none flagged, the 'resolve'/'attempt' items of that week.
      const prev = plan.days.filter((d) => d.n < n && d.n >= n - 6 && d.kind === 'study').flatMap((d) => d.problems);
      const flagged = prev.filter((p) => state.flag[p.slug]);
      if (flagged.length) return flagged.map((p) => ({ ...p, reviewFlag: true }));
      return prev.filter((p) => p.diff !== 'Easy').slice(-3).map((p) => ({ ...p, reviewPick: true }));
    }

    function dayCard(day, probs, dn, complete, newTopics, isToday, open) {
      const start = state.starts[meta.days];
      const dateLabel = start ? fmt(addDays(start, day.n - 1)) : null;
      const kindLabel = day.kind === 'mock' ? `Mock OA #${day.mockNo}` : day.kind === 'review' ? 'Review + contest' : day.topics.join(' · ');
      const det = h('details', { class: `day day-${day.kind}${complete ? ' is-complete' : ''}${isToday ? ' is-today' : ''}`, id: `day-${day.n}`, open: open || null });
      det.addEventListener('toggle', () => { openState[day.n] = det.open; });
      det.append(h('summary', {},
        h('span', { class: 'day-n' }, `Day ${day.n}`),
        dateLabel && h('span', { class: 'day-date muted' }, dateLabel),
        isToday && h('span', { class: 'today-badge' }, 'Today'),
        h('span', { class: 'day-kind' }, kindLabel),
        day.kind !== 'review' && h('span', { class: 'day-count muted' }, complete ? 'Done' : `${dn}/${probs.length}`)));

      const body = h('div', { class: 'day-body' });
      if (day.kind === 'study' && newTopics.length) {
        newTopics.forEach((name) => {
          const t = D.topics.find((x) => x.name === name);
          body.append(h('div', { class: 'pattern-box' },
            h('div', { class: 'small muted' }, `New pattern: ${t.name}`),
            h('div', {}, t.template),
            h('a', { class: 'small', href: `patterns.html#${t.id}` }, 'Full template and notes →')));
        });
      }
      if (day.kind === 'mock') {
        body.append(h('p', { class: 'small' }, 'Treat this as a real online assessment: 90 minutes, 4 problems, no editorials. Read all four first and solve the easiest first. If you are stuck at 10 minutes, submit a brute force. Mark a problem done only if it passed all tests inside the time.'), timer());
      }
      if (day.kind === 'review') {
        body.append(h('p', { class: 'small' },
          probs.some((p) => p.reviewFlag)
            ? 'Re-solve every problem you flagged this week, from a blank editor, without notes.'
            : 'Nothing flagged this week, so re-solve these three Mediums from memory under 20 minutes each.'),
          h('p', { class: 'small' }, 'Then take a LeetCode contest, live or virtual: ', h('a', { href: 'https://leetcode.com/contest/', target: '_blank', rel: 'noopener' }, 'leetcode.com/contest'), '. Afterwards, upsolve one problem you could not finish.'));
      }
      body.append(h('ul', { class: 'prob-list' }, probs.map((p) => probRow(p, day.kind === 'review' ? `${meta.days}-${day.n}-${p.slug}` : null))));
      det.append(body);
      return det;
    }

    function probRow(p, reviewKey) {
      const id = `p-${p.slug}-${Math.random().toString(36).slice(2, 7)}`;
      const isDone = reviewKey ? !!state.reviewed[reviewKey] : !!state.done[p.slug];
      const store = reviewKey ? state.reviewed : state.done, key = reviewKey || p.slug;
      const isFlag = !!state.flag[p.slug];
      return h('li', { class: `prob${isDone ? ' is-done' : ''}` },
        h('input', { type: 'checkbox', id, checked: isDone || null, 'aria-label': reviewKey ? `Mark ${p.title} re-solved` : `Mark ${p.title} done`, onchange: (e) => { if (e.target.checked) store[key] = todayISO(); else delete store[key]; save(); draw(); } }),
        h('a', { class: 'prob-title', href: LC(p.slug), target: '_blank', rel: 'noopener' }, p.title, h('span', { class: 'ext', 'aria-hidden': 'true' }, ' ↗')),
        h('span', { class: 'prob-meta' },
          diffPill(p.diff),
          noteTag(p.note),
          p.topicName && p.topicName !== 'Mock OA' && h('span', { class: 'tag' }, p.topicName),
          h('button', { class: `flag${isFlag ? ' is-on' : ''}`, type: 'button', 'aria-pressed': String(isFlag), title: 'Flag if you needed a hint. Flagged problems return on review days.', onclick: () => { if (state.flag[p.slug]) delete state.flag[p.slug]; else state.flag[p.slug] = 1; save(); draw(); } }, isFlag ? '⚑ Needed help' : '⚐ Flag')));
    }

    draw();
  }

  /* ---------- mock OA timer ---------- */
  function timer() {
    let total = 90 * 60, left = total, handle = null;
    const disp = h('span', { class: 'timer-display', 'aria-live': 'off' }, '90:00');
    const show = () => { const m = Math.floor(left / 60), s = left % 60; disp.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; disp.classList.toggle('is-low', left <= 600); };
    const startBtn = h('button', { class: 'btn btn-primary btn-sm', type: 'button' }, 'Start 90-min timer');
    const resetBtn = h('button', { class: 'btn btn-sm', type: 'button' }, 'Reset');
    startBtn.addEventListener('click', () => {
      if (handle) { clearInterval(handle); handle = null; startBtn.textContent = 'Resume'; return; }
      startBtn.textContent = 'Pause';
      handle = setInterval(() => { left = Math.max(0, left - 1); show(); if (!left) { clearInterval(handle); handle = null; startBtn.textContent = 'Time up'; disp.textContent = "Time's up"; } }, 1000);
    });
    resetBtn.addEventListener('click', () => { clearInterval(handle); handle = null; left = total; startBtn.textContent = 'Start 90-min timer'; show(); });
    return h('div', { class: 'timer' }, disp, startBtn, resetBtn);
  }

  window.DSAApp = { buildPlan, renderHub, renderPlanPage };
})();
