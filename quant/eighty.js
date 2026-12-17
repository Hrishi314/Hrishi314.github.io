/* 80 in 8 simulator: 80 four-option questions in 8 minutes, negative marking, no going back. */
(function () {
  'use strict';
  const { h, store, fmtDate, fmtSec, clock, download, readJSONFile, lineChart } = window.Drill;
  const { TYPES, build } = window.EightyQ;
  const $ = (id) => document.getElementById(id);
  const TYPE_KEYS = Object.keys(TYPES);

  const DB = store('quant-80in8-v1', () => ({ v: 1, settings: null, sessions: [] }));
  let db = DB.load();
  if (!Array.isArray(db.sessions)) db = { v: 1, settings: null, sessions: [] };
  const save = () => DB.save(db);

  /* ---------- GitHub backup ---------- */
  if (!Array.isArray(db.deleted)) db.deleted = [];
  const GH = {
    tool: '80-in-8', label: '80 in 8', path: 'sessions/80-in-8.json',
    getDb: () => db,
    setDb: (m) => { db.sessions = m.sessions; db.deleted = m.deleted; save(); renderHistory(); },
  };
  const changed = () => { save(); window.GHSync.autoSync(GH); };
  const forget = (ids) => { db.deleted = [...new Set(db.deleted.concat(ids))]; };

  const DEFAULTS = { mode: 'exam', pen: 1, skip: true, count: 40, types: TYPE_KEYS.slice(), feedback: true };
  let st = Object.assign({}, DEFAULTS, db.settings || {});
  st.types = (st.types || []).filter((t) => TYPES[t]); if (!st.types.length) st.types = TYPE_KEYS.slice();
  if (![0, 1, 2].includes(st.pen)) st.pen = 1;
  if (![20, 40, 80].includes(st.count)) st.count = 40;
  const persist = () => { db.settings = st; save(); };

  const SEC_PER_Q = 6;
  const rules = (s) => ({
    n: s.mode === 'exam' ? 80 : s.count,
    secs: (s.mode === 'exam' ? 80 : s.count) * SEC_PER_Q,
    pen: s.pen, skip: s.skip,
    types: s.mode === 'exam' ? TYPE_KEYS.slice() : s.types.slice(),
    feedback: s.mode === 'practice' && s.feedback,
  });
  const penStr = (p) => (p ? '−' + p : '0');
  const rulesStr = (r) => `+1 / ${penStr(r.pen)} / skip ${r.skip ? '0' : 'off'}`;
  const modeStr = (s) => (s.mode === 'exam' ? 'Exam · 80 in 8:00' : `Practice · ${s.n} in ${clock(s.secs * 1000)}`);

  /* ---------- setup ---------- */
  function chips(el, items, cur, on) {
    $(el).replaceChildren(...items.map(([v, label]) => h('button', { type: 'button', class: 'chip' + (cur === v ? ' is-active' : ''), 'aria-pressed': String(cur === v), onclick: () => { on(v); persist(); renderSetup(); } }, label)));
  }
  function renderSetup() {
    chips('mode-chips', [['exam', 'Exam: 80 in 8'], ['practice', 'Practice']], st.mode, (v) => (st.mode = v));
    $('mode-desc').textContent = st.mode === 'exam'
      ? 'The full test: 80 questions across all question types, 8 minutes, no feedback until the end.'
      : 'Shorter sets on the question types you choose, at the same 6 seconds per question, with optional right/wrong feedback.';
    const po = $('practice-opts');
    po.replaceChildren();
    if (st.mode === 'practice') {
      po.append(
        h('p', { class: 'opt-label' }, 'Questions'),
        h('div', { class: 'opt-group', id: 'count-chips' }),
        h('p', { class: 'opt-label' }, 'Question types'),
        h('div', { class: 'opt-group' }, TYPE_KEYS.map((t) => h('button', { type: 'button', class: 'chip' + (st.types.includes(t) ? ' is-active' : ''), 'aria-pressed': String(st.types.includes(t)), onclick: () => {
          st.types = st.types.includes(t) ? st.types.filter((x) => x !== t) : st.types.concat(t);
          if (!st.types.length) st.types = [t];
          persist(); renderSetup();
        } }, TYPES[t].name))),
        h('p', { class: 'opt-label' }, 'Feedback'),
        h('div', { class: 'opt-group', id: 'fb-chips' }),
      );
      chips('count-chips', [[20, '20 · 2:00'], [40, '40 · 4:00'], [80, '80 · 8:00']], st.count, (v) => (st.count = v));
      chips('fb-chips', [[true, 'Show right/wrong'], [false, 'Hidden, like the exam']], st.feedback, (v) => (st.feedback = v));
    }
    chips('pen-chips', [[1, '−1 (default)'], [2, '−2 (strict)'], [0, '0 (no penalty)']], st.pen, (v) => (st.pen = v));
    chips('skip-chips', [[true, 'Allowed, scores 0'], [false, 'Not allowed']], st.skip, (v) => (st.skip = v));
    $('skip-help').hidden = !st.skip;
    const r = rules(st);
    $('setup-summary').textContent = `${modeStr({ mode: st.mode, n: r.n, secs: r.secs })} · ${rulesStr(r)}`;
  }

  /* ---------- run ---------- */
  let run = null;

  function start() {
    const r = rules(st);
    const qs = build(r.n, r.types);
    const now = performance.now();
    run = { r, mode: st.mode, qs, i: 0, picks: [], t0: now, end: now + r.secs * 1000, qT: now, raf: 0, lock: false, escAt: -Infinity };
    $('setup').hidden = true; $('result').hidden = true; $('arena').hidden = false;
    $('q-total').textContent = r.n;
    $('skip-btn').hidden = !r.skip;
    $('arena-label').textContent = `${modeStr({ mode: st.mode, n: r.n, secs: r.secs })} · ${rulesStr(r)}`;
    resetQuitHint();
    show();
    tick();
  }

  function show() {
    const q = run.qs[run.i];
    $('q-num').textContent = run.i + 1;
    $('q-bar').style.width = (run.i / run.r.n) * 100 + '%';
    $('problem').textContent = q.text + ' =';
    $('choices').replaceChildren(...q.options.map((o, k) => h('button', { type: 'button', class: 'choice', onclick: () => answer(k) }, [h('span', { class: 'key' }, k + 1), o])));
    run.qT = performance.now();
    run.lock = false;
  }

  function answer(k) {
    if (!run || run.lock) return;
    const q = run.qs[run.i], ms = Math.round(performance.now() - run.qT);
    const chosen = k == null ? null : q.options[k];
    run.picks.push({ chosen, ms });
    if (run.r.feedback && chosen != null) {
      run.lock = true;
      const btns = $('choices').children;
      btns[k].classList.add(chosen === q.answer ? 'is-right' : 'is-wrong');
      if (chosen !== q.answer) btns[q.options.indexOf(q.answer)].classList.add('is-right');
      setTimeout(advance, chosen === q.answer ? 250 : 900);
    } else advance();
  }

  function advance() {
    if (!run) return;
    run.i++;
    if (run.i >= run.r.n) return finish();
    show();
  }

  function tick() {
    if (!run) return;
    const left = run.end - performance.now();
    const el = $('time-left');
    el.textContent = clock(left);
    el.classList.toggle('is-low', left <= 30000);
    if (left <= 0) return finish();
    run.raf = requestAnimationFrame(tick);
  }

  function resetQuitHint() { $('quit-hint').replaceChildren(h('kbd', null, 'Esc'), ' twice quits without saving · ', h('button', { class: 'linkish', type: 'button', onclick: quitArm }, 'Quit')); }
  function quitArm() {
    if (!run) return;
    const now = performance.now();
    if (now - run.escAt < 2500) return quit();
    run.escAt = now;
    $('quit-hint').replaceChildren(h('strong', { class: 'bad' }, 'Press Esc or Quit again to abandon this run'));
    setTimeout(() => { if (run && performance.now() - run.escAt >= 2400) resetQuitHint(); }, 2500);
  }
  function quit() {
    cancelAnimationFrame(run.raf);
    run = null;
    $('arena').hidden = true; $('setup').hidden = false;
    $('start-btn').focus();
  }

  function finish() {
    cancelAnimationFrame(run.raf);
    const R = run; run = null;
    const elapsed = Math.min(R.r.secs * 1000, Math.round(performance.now() - R.t0));
    const items = R.picks.map((p, i) => { const q = R.qs[i]; return [q.type, q.text, q.answer, p.chosen == null ? '' : p.chosen, p.ms]; });
    const s = summarize(items, R.r.n);
    const session = Object.assign({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: Date.now(),
      mode: R.mode, n: R.r.n, secs: R.r.secs, pen: R.r.pen, skip: R.r.skip, types: R.r.types, elapsed, items,
    }, s, { net: s.correct - R.r.pen * s.wrong });
    db.sessions.push(session);
    const ok = save();
    window.GHSync.autoSync(GH);
    showResult(session, ok);
    lastId = session.id;
    renderHistory();
  }

  function summarize(items, n) {
    let correct = 0, wrong = 0, skipped = 0, ms = 0;
    const byType = {};
    items.forEach(([t, , ans, ch, m]) => {
      const b = (byType[t] = byType[t] || { n: 0, c: 0, w: 0, s: 0, ms: 0 });
      b.n++; b.ms += m; ms += m;
      if (ch === '') { skipped++; b.s++; } else if (ch === ans) { correct++; b.c++; } else { wrong++; b.w++; }
    });
    return { correct, wrong, skipped, unreached: n - items.length, ms, byType };
  }

  /* ---------- results & review ---------- */
  function showResult(s, saved, fromHistory) {
    const answered = s.correct + s.wrong;
    const acc = answered ? Math.round((s.correct / answered) * 100) : 0;
    const prior = db.sessions.filter((x) => x.id !== s.id && x.mode === s.mode && x.n === s.n && x.pen === s.pen && x.ts < s.ts);
    const prevBest = prior.length ? Math.max(...prior.map((x) => x.net)) : null;
    // pace: how many questions had been dealt with at each quarter of the time
    let t = 0; const marks = [0.25, 0.5, 0.75].map((f) => f * s.secs * 1000), at = [0, 0, 0];
    s.items.forEach(([, , , , m]) => { t += m; marks.forEach((mk, j) => { if (t <= mk) at[j]++; }); });

    const box = $('result');
    const reviewWrap = h('div');
    box.replaceChildren(...[
      h('div', { class: 'result-head' }, [
        h('div', null, [
          h('div', { class: 'small muted' }, fromHistory ? 'Review · ' + fmtDate(s.ts) : 'Net score'),
          h('div', { class: 'big-score' }, s.net),
          h('div', { class: 'small muted' }, `${modeStr(s)} · ${rulesStr(s)}`),
        ]),
        fromHistory ? null : h('div', null, prevBest == null
          ? h('span', { class: 'badge-best' }, 'First attempt with these rules')
          : s.net > prevBest ? h('span', { class: 'badge-best' }, `New best (previous ${prevBest})`) : h('span', { class: 'small muted' }, `Best with these rules: ${prevBest}`)),
      ]),
      h('div', { class: 'mini-stats' }, [
        h('div', null, [h('b', { class: 'ok' }, s.correct), h('span', null, 'correct (+' + s.correct + ')')]),
        h('div', null, [h('b', { class: s.wrong ? 'bad' : '' }, s.wrong), h('span', null, `wrong (${s.pen ? '−' + s.pen * s.wrong : '0'})`)]),
        h('div', null, [h('b', null, s.skipped), h('span', null, 'skipped (0)')]),
        h('div', null, [h('b', null, s.unreached), h('span', null, 'not reached (0)')]),
        h('div', null, [h('b', null, acc + '%'), h('span', null, 'accuracy on answered')]),
        h('div', null, [h('b', null, s.items.length ? fmtSec(s.ms / s.items.length) : '—'), h('span', null, 'average per question (target 6s)')]),
      ]),
      s.mode === 'exam' ? h('div', { class: 'callout' }, [
        h('p', null, [h('strong', null, 'Pace. '), `Questions done by 2:00 / 4:00 / 6:00: ${at.join(' / ')} (on pace: 20 / 40 / 60).`]),
        s.pen === 1 ? h('p', null, `Unofficial benchmarks: about 55 net is often quoted as a pass line and 70+ as competitive. ${s.net >= 70 ? 'You are in the competitive band.' : s.net >= 55 ? 'You are over the quoted pass line; push for 70.' : `You need ${55 - s.net} more net points for the quoted pass line.`}`) : null,
        s.wrong * s.pen > 5 ? h('p', null, `Wrong answers cost ${s.wrong * s.pen} points. When unsure, skipping is cheaper than guessing.`) : null,
      ]) : null,
      h('h3', { style: 'font-size:1rem; margin:1.3rem 0 0.4rem' }, 'By question type'),
      h('div', { class: 'table-wrap' }, h('table', { class: 'log-table' }, [
        h('thead', null, h('tr', null, ['Type', 'Seen', 'Correct', 'Wrong', 'Skipped', 'Accuracy', 'Avg time'].map((x, i) => h('th', { class: i ? 'num' : '' }, x)))),
        h('tbody', null, TYPE_KEYS.filter((k) => s.byType[k]).map((k) => {
          const b = s.byType[k], a = b.c + b.w;
          return h('tr', null, [h('td', null, TYPES[k].name), h('td', { class: 'num' }, b.n), h('td', { class: 'num' }, b.c), h('td', { class: 'num' }, b.w), h('td', { class: 'num' }, b.s),
            h('td', { class: 'num' }, a ? Math.round((b.c / a) * 100) + '%' : '—'), h('td', { class: 'num' }, fmtSec(b.ms / b.n))]);
        })),
      ])),
      h('h3', { style: 'font-size:1rem; margin:1.3rem 0 0.4rem' }, 'Review'),
      reviewWrap,
      saved === false ? h('p', { class: 'small bad' }, 'This browser blocked storage, so the attempt was not saved.') : null,
      fromHistory ? null : h('p', { class: 'small muted gh-inline', 'data-path': GH.path }, window.GHSync.ready() ? 'GitHub backup: syncing…' : 'GitHub backup is off. Connect it under Your attempts.'),
      h('div', { class: 'btn-row', style: 'margin-top:1.2rem' }, [
        h('button', { class: 'btn btn-primary', type: 'button', id: 'again-btn', onclick: start }, fromHistory ? 'Start a new attempt' : 'Try again'),
        h('button', { class: 'btn', type: 'button', onclick: () => { box.hidden = true; $('setup').hidden = false; } }, 'Change settings'),
      ]),
    ].filter(Boolean));
    renderReview(reviewWrap, s.items, 'issues');
    $('arena').hidden = true; $('setup').hidden = true; box.hidden = false;
    if (fromHistory) box.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else { $('again-btn').focus({ preventScroll: true }); box.scrollIntoView({ block: 'start' }); }
  }

  function renderReview(wrap, items, which) {
    const filt = { issues: (it) => it[3] !== it[2], wrong: (it) => it[3] !== '' && it[3] !== it[2], skipped: (it) => it[3] === '', all: () => true };
    const rows = items.map((it, i) => [i, it]).filter(([, it]) => filt[which](it));
    wrap.replaceChildren(
      h('div', { class: 'opt-group', style: 'margin-bottom:0.6rem' }, [['issues', 'Wrong + skipped'], ['wrong', 'Wrong'], ['skipped', 'Skipped'], ['all', 'All']].map(([k, label]) =>
        h('button', { type: 'button', class: 'chip' + (which === k ? ' is-active' : ''), onclick: () => renderReview(wrap, items, k) }, label))),
      rows.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'log-table' }, [
        h('thead', null, h('tr', null, [h('th', { class: 'num' }, '#'), h('th', null, 'Question'), h('th', null, 'Your answer'), h('th', null, 'Correct'), h('th', { class: 'num' }, 'Time'), h('th', null, 'Type')])),
        h('tbody', null, rows.map(([i, [t, text, ans, ch, ms]]) => h('tr', null, [
          h('td', { class: 'num' }, i + 1), h('td', { class: 'mono' }, text),
          h('td', { class: 'mono ' + (ch === '' ? 'muted' : ch === ans ? 'ok' : 'bad') }, ch === '' ? 'skipped' : ch),
          h('td', { class: 'mono' }, ans), h('td', { class: 'num' }, fmtSec(ms)), h('td', { class: 'small muted' }, TYPES[t] ? TYPES[t].name : t),
        ]))),
      ])) : h('p', { class: 'small muted' }, 'Nothing to show for this filter.'),
    );
  }

  /* ---------- history ---------- */
  let filter = 'exam', lastId = null;
  function renderHistory() {
    const all = db.sessions;
    const nEx = all.filter((s) => s.mode === 'exam').length;
    const sel = $('hist-filter');
    sel.replaceChildren(
      h('option', { value: 'exam' }, `Exam attempts (${nEx})`),
      h('option', { value: 'practice' }, `Practice sets (${all.length - nEx})`),
      h('option', { value: 'all' }, `Everything (${all.length})`),
    );
    sel.value = filter;
    const rows = filter === 'all' ? all : all.filter((s) => s.mode === filter);
    const nets = rows.map((s) => s.net);
    const last5 = nets.slice(-5);
    const tile = (v, label, sub) => h('div', { class: 'stat' }, [h('div', { class: 'stat-value' }, v), h('div', { class: 'stat-label' }, label), sub ? h('div', { class: 'stat-sub muted' }, sub) : null]);
    const totC = rows.reduce((a, s) => a + s.correct, 0), totW = rows.reduce((a, s) => a + s.wrong, 0);
    $('hist-stats').replaceChildren(
      tile(rows.length, 'Attempts', rows.length ? 'since ' + new Date(rows[0].ts).toLocaleDateString() : 'none yet'),
      tile(nets.length ? Math.max(...nets) : '—', 'Best net score', filter === 'exam' ? 'out of 80' : ''),
      tile(last5.length ? (last5.reduce((a, b) => a + b, 0) / last5.length).toFixed(1) : '—', 'Average of last 5', 'net score'),
      tile(totC + totW ? Math.round((totC / (totC + totW)) * 100) + '%' : '—', 'Accuracy', 'on answered questions'),
    );
    $('chart-title').textContent = filter === 'exam' ? 'Net score by exam attempt' : 'Net score by attempt (mixed lengths)';
    lineChart($('hist-chart'), rows.map((s) => ({ y: s.net, tip: `${fmtDate(s.ts)} · ${s.correct}✓ ${s.wrong}✗ ${s.skipped} skipped · ${rulesStr(s)}` })), {
      label: $('chart-title').textContent, name: 'Attempt', empty: 'Finish an attempt to start your trend line.',
    });

    const tbl = $('hist-table');
    if (!rows.length) { tbl.replaceChildren(h('p', { class: 'small muted', style: 'margin:0' }, 'No attempts saved yet.')); return; }
    tbl.replaceChildren(h('table', { class: 'log-table' }, [
      h('thead', null, h('tr', null, ['When', 'Mode', 'Rules', 'Net', 'Correct', 'Wrong', 'Skipped', 'Not reached', 'Avg time', ''].map((x, i) => h('th', { class: i >= 3 && i <= 8 ? 'num' : '' }, x)))),
      h('tbody', null, rows.slice().reverse().map((s) => h('tr', { class: s.id === lastId ? 'is-new' : '' }, [
        h('td', { style: 'white-space:nowrap' }, fmtDate(s.ts)),
        h('td', null, modeStr(s)),
        h('td', { style: 'white-space:nowrap' }, rulesStr(s)),
        h('td', { class: 'num' }, h('strong', null, s.net)),
        h('td', { class: 'num' }, s.correct), h('td', { class: 'num' }, s.wrong), h('td', { class: 'num' }, s.skipped), h('td', { class: 'num' }, s.unreached),
        h('td', { class: 'num' }, s.items.length ? fmtSec(s.ms / s.items.length) : '—'),
        h('td', { style: 'white-space:nowrap' }, [
          h('button', { class: 'linkish small', type: 'button', onclick: () => { if (!run) showResult(s, null, true); } }, 'Review'), ' ',
          h('button', { class: 'icon-btn', type: 'button', title: 'Delete this attempt', 'aria-label': 'Delete attempt from ' + fmtDate(s.ts), onclick: (e) => twoStep(e.currentTarget, '✕', 'Delete?', () => {
            forget([s.id]); db.sessions = db.sessions.filter((x) => x.id !== s.id); changed(); renderHistory();
          }) }, '✕'),
        ]),
      ]))),
    ]));
  }

  function twoStep(btn, idle, armed, act) {
    if (btn.dataset.armed) { act(); return; }
    btn.dataset.armed = '1'; btn.textContent = armed;
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = idle; } }, 3000);
  }
  function msg(text) { const m = $('backup-msg'); m.textContent = text; m.hidden = false; }
  function toCSV() {
    const head = ['date', 'mode', 'questions', 'seconds', 'wrong_penalty', 'skip_allowed', 'net', 'correct', 'wrong', 'skipped', 'not_reached', 'avg_s', ...TYPE_KEYS.map((k) => k + '_correct_of_seen')];
    return [head.join(',')].concat(db.sessions.map((s) => [
      new Date(s.ts).toISOString(), s.mode, s.n, s.secs, s.pen, s.skip, s.net, s.correct, s.wrong, s.skipped, s.unreached,
      s.items.length ? (s.ms / s.items.length / 1000).toFixed(2) : '',
      ...TYPE_KEYS.map((k) => (s.byType[k] ? `${s.byType[k].c}/${s.byType[k].n}` : '')),
    ].join(','))).join('\n');
  }

  /* ---------- wire up ---------- */
  $('start-btn').addEventListener('click', start);
  $('skip-btn').addEventListener('click', () => { if (run && run.r.skip) answer(null); });
  document.addEventListener('keydown', (e) => {
    if (!run) return;
    if (e.key === 'Escape') { e.preventDefault(); quitArm(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[1-4]$/.test(e.key)) { e.preventDefault(); answer(+e.key - 1); }
    else if ((e.key === 's' || e.key === 'S') && run.r.skip) { e.preventDefault(); answer(null); }
    else if (e.key === 'Enter' || e.key === ' ') e.preventDefault(); // avoid double-answering via the focused button
  });
  $('hist-filter').addEventListener('change', (e) => { filter = e.target.value; renderHistory(); });
  $('export-json').addEventListener('click', () => download('80-in-8-attempts.json', JSON.stringify(db, null, 2)));
  $('export-csv').addEventListener('click', () => download('80-in-8-attempts.csv', toCSV(), 'text/csv'));
  $('import-json').addEventListener('change', (e) => readJSONFile(e.target, (err, data) => {
    if (err || !data || !Array.isArray(data.sessions)) return msg('That file is not an attempts export.');
    const have = new Set(db.sessions.map((s) => s.id));
    const gone = new Set(db.deleted);
    const add = data.sessions.filter((s) => s && s.id && !have.has(s.id) && !gone.has(s.id) && typeof s.net === 'number' && Array.isArray(s.items) && s.byType);
    db.sessions = db.sessions.concat(add).sort((a, b) => a.ts - b.ts);
    changed(); renderHistory();
    msg(`Imported ${add.length} new attempt${add.length === 1 ? '' : 's'}.`);
  }));
  $('clear-all').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    twoStep(btn, 'Delete all attempts', 'Click again to delete all', () => {
      forget(db.sessions.map((s) => s.id)); db.sessions = []; changed(); renderHistory(); msg('All attempts deleted.');
      delete btn.dataset.armed; btn.textContent = 'Delete all attempts';
    });
  });

  renderSetup();
  renderHistory();
  window.GHSync.panel($('gh-panel'), GH);
  window.GHSync.autoSync(GH);
})();
