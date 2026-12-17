/* Speed arithmetic drill: timed, auto-advancing, with a saved per-session history. */
(function () {
  'use strict';
  const { h, store, fmtDate, fmtSec, clock, rand, pick, download, readJSONFile, lineChart } = window.Drill;
  const $ = (id) => document.getElementById(id);

  const DB = store('quant-arith-v1', () => ({ v: 1, settings: null, sessions: [] }));
  let db = DB.load();
  if (!Array.isArray(db.sessions)) db = { v: 1, settings: null, sessions: [] };

  const OPS = {
    add: { sym: '+', name: 'Addition', range: 'add' },
    sub: { sym: '−', name: 'Subtraction', range: 'add' },
    mul: { sym: '×', name: 'Multiplication', range: 'mul' },
    div: { sym: '÷', name: 'Division', range: 'mul' },
  };
  const OP_KEYS = Object.keys(OPS);
  // add: [aLo, aHi, bLo, bHi] for a + b; mul: [aLo, aHi, bLo, bHi] for a × b
  const PRESETS = {
    easy: { name: 'Easy', add: [2, 50, 2, 50], mul: [2, 10, 2, 20], desc: 'Two-digit sums, times tables to 10 × 20. A warm-up.' },
    standard: { name: 'Standard', add: [2, 100, 2, 100], mul: [2, 12, 2, 100], desc: 'The classic trading-screen drill: sums to 100 + 100, products to 12 × 100. Use this for your logged baseline.' },
    hard: { name: 'Hard', add: [10, 500, 10, 500], mul: [2, 25, 10, 200], desc: 'Three-digit sums and products up to 25 × 200.' },
    expert: { name: 'Expert', add: [100, 999, 100, 999], mul: [11, 99, 11, 99], desc: 'Three-digit sums and two-digit × two-digit products.' },
  };
  const DURATIONS = [30, 60, 120, 300, 600];
  const DEFAULTS = { ops: { add: true, sub: true, mul: true, div: true }, add: PRESETS.standard.add.slice(), mul: PRESETS.standard.mul.slice(), duration: 120 };

  let settings = sanitize(db.settings || DEFAULTS);

  function sanitize(s) {
    const out = { ops: {}, add: [], mul: [], duration: DURATIONS.includes(+s.duration) ? +s.duration : 120 };
    OP_KEYS.forEach((k) => (out.ops[k] = !!(s.ops && s.ops[k])));
    if (!OP_KEYS.some((k) => out.ops[k])) out.ops.add = true;
    ['add', 'mul'].forEach((r) => {
      const src = Array.isArray(s[r]) && s[r].length === 4 ? s[r] : DEFAULTS[r];
      const v = src.map((n) => Math.max(1, Math.min(99999, Math.round(+n) || 1)));
      if (v[0] > v[1]) [v[0], v[1]] = [v[1], v[0]];
      if (v[2] > v[3]) [v[2], v[3]] = [v[3], v[2]];
      out[r] = v;
    });
    return out;
  }
  const same = (a, b) => a.every((v, i) => v === b[i]);
  function presetOf(s) {
    for (const [k, p] of Object.entries(PRESETS)) if (same(s.add, p.add) && same(s.mul, p.mul)) return k;
    return 'custom';
  }
  const opsStr = (s) => OP_KEYS.filter((k) => s.ops[k]).map((k) => OPS[k].sym).join(' ');
  const durStr = (d) => (d < 60 ? d + ' s' : d / 60 + ' min');
  function cfgKey(s) {
    const usesAdd = s.ops.add || s.ops.sub, usesMul = s.ops.mul || s.ops.div;
    return [OP_KEYS.filter((k) => s.ops[k]).join(','), usesAdd ? s.add.join('-') : '', usesMul ? s.mul.join('-') : '', s.duration].join('|');
  }
  function cfgLabel(s) {
    const p = presetOf(s);
    let name = p === 'custom' ? 'Custom' : PRESETS[p].name;
    if (p === 'custom') {
      const parts = [];
      if (s.ops.add || s.ops.sub) parts.push(`+ ${s.add[0]}–${s.add[1]} & ${s.add[2]}–${s.add[3]}`);
      if (s.ops.mul || s.ops.div) parts.push(`× ${s.mul[0]}–${s.mul[1]} & ${s.mul[2]}–${s.mul[3]}`);
      name += ` (${parts.join('; ')})`;
    }
    return `${name} · ${opsStr(s)} · ${durStr(s.duration)}`;
  }
  const save = () => DB.save(db);

  /* ---------- GitHub backup ---------- */
  if (!Array.isArray(db.deleted)) db.deleted = [];
  const GH = {
    tool: 'speed-arithmetic', label: 'Speed arithmetic', path: 'sessions/speed-arithmetic.json',
    getDb: () => db,
    setDb: (m) => { db.sessions = m.sessions; db.deleted = m.deleted; save(); renderHistory(); },
  };
  const changed = () => { save(); window.GHSync.autoSync(GH); };
  const forget = (ids) => { db.deleted = [...new Set(db.deleted.concat(ids))]; };

  /* ---------- setup UI ---------- */
  function renderSetup() {
    const p = presetOf(settings);
    $('preset-chips').replaceChildren(...[...Object.keys(PRESETS), 'custom'].map((k) =>
      h('button', { type: 'button', class: 'chip' + (p === k ? ' is-active' : ''), 'aria-pressed': String(p === k), onclick: () => {
        if (k !== 'custom') { settings.add = PRESETS[k].add.slice(); settings.mul = PRESETS[k].mul.slice(); renderSetup(); persist(); }
        else { const first = document.querySelector('#op-rows input[type=number]:not(:disabled)'); if (first) first.focus(); }
      } }, k === 'custom' ? 'Custom' : PRESETS[k].name)));
    $('preset-desc').textContent = p === 'custom' ? 'Your own ranges. Edit any number on the right.' : PRESETS[p].desc;

    $('duration-chips').replaceChildren(...DURATIONS.map((d) =>
      h('button', { type: 'button', class: 'chip' + (settings.duration === d ? ' is-active' : ''), 'aria-pressed': String(settings.duration === d), onclick: () => { settings.duration = d; renderSetup(); persist(); } }, durStr(d))));

    const rows = OP_KEYS.map((k) => {
      const op = OPS[k], r = settings[op.range];
      const inverse = k === 'sub' || k === 'div';
      const num = (i) => h('input', { type: 'number', min: 1, max: 99999, value: r[i], disabled: inverse || !settings.ops[k], 'aria-label': `${op.name} range value ${i + 1}`,
        onchange: (e) => { settings[op.range][i] = +e.target.value; settings = sanitize(settings); renderSetup(); persist(); } });
      return h('div', { class: 'op-row' + (settings.ops[k] ? '' : ' is-off') }, [
        h('label', { class: 'op-toggle' }, [
          h('input', { type: 'checkbox', checked: settings.ops[k], onchange: (e) => {
            settings.ops[k] = e.target.checked;
            if (!OP_KEYS.some((o) => settings.ops[o])) { settings.ops[k] = true; e.target.checked = true; }
            renderSetup(); persist();
          } }), op.name,
        ]),
        inverse
          ? h('div', { class: 'range' }, k === 'sub' ? 'Addition problems in reverse' : 'Multiplication problems in reverse')
          : h('div', { class: 'range' }, [h('span', { class: 'rg' }, [num(0), 'to', num(1)]), h('span', { class: 'rg-op' }, op.sym), h('span', { class: 'rg' }, [num(2), 'to', num(3)])]),
      ]);
    });
    $('op-rows').replaceChildren(...rows);
    $('setup-summary').textContent = cfgLabel(settings);
  }
  function persist() { db.settings = settings; save(); }

  /* ---------- game ---------- */
  let game = null;

  function gen(s, prevText) {
    const ops = OP_KEYS.filter((k) => s.ops[k]);
    for (let tries = 0; tries < 20; tries++) {
      const op = pick(ops);
      let q;
      if (op === 'add' || op === 'sub') {
        const a = rand(s.add[0], s.add[1]), b = rand(s.add[2], s.add[3]);
        q = op === 'add' ? { op, text: `${a} + ${b}`, ans: a + b } : { op, text: `${a + b} − ${a}`, ans: b };
      } else {
        const a = rand(s.mul[0], s.mul[1]), b = rand(s.mul[2], s.mul[3]);
        q = op === 'mul' ? { op, text: `${a} × ${b}`, ans: a * b } : { op, text: `${a * b} ÷ ${a}`, ans: b };
      }
      if (q.text !== prevText) return q;
    }
    return null;
  }

  function start() {
    settings = sanitize(settings);
    persist();
    const now = performance.now();
    game = { s: JSON.parse(JSON.stringify(settings)), t0: now, end: now + settings.duration * 1000, score: 0, solved: [], cur: null, curT: now, raf: 0 };
    $('setup').hidden = true; $('result').hidden = true; $('arena').hidden = false;
    $('arena-label').textContent = cfgLabel(game.s);
    $('score').textContent = '0';
    const inp = $('answer');
    inp.disabled = false; inp.value = '';
    next();
    inp.focus();
    tick();
  }

  function next() {
    game.cur = gen(game.s, game.cur && game.cur.text);
    game.curT = performance.now();
    $('problem').textContent = game.cur.text + ' =';
    $('answer').value = '';
  }

  function tick() {
    if (!game) return;
    const left = game.end - performance.now();
    const el = $('time-left');
    el.textContent = clock(left);
    el.classList.toggle('is-low', left <= 10000);
    if (left <= 0) return finish();
    game.raf = requestAnimationFrame(tick);
  }

  function onInput() {
    if (!game) return;
    const v = $('answer').value.trim();
    if (v === '' || !/^-?\d+$/.test(v)) return;
    if (+v === game.cur.ans) {
      const now = performance.now();
      game.solved.push({ op: game.cur.op, text: game.cur.text, ms: Math.round(now - game.curT) });
      game.score++;
      $('score').textContent = game.score;
      next();
    }
  }

  function quit() {
    if (!game) return;
    cancelAnimationFrame(game.raf);
    game = null;
    $('arena').hidden = true; $('setup').hidden = false;
    $('start-btn').focus();
  }

  function finish() {
    cancelAnimationFrame(game.raf);
    $('answer').disabled = true;
    const g = game; game = null;
    const ops = {};
    g.solved.forEach((p) => { (ops[p.op] = ops[p.op] || { n: 0, ms: 0 }); ops[p.op].n++; ops[p.op].ms += p.ms; });
    const slow = g.solved.slice().sort((a, b) => b.ms - a.ms).slice(0, 5).map((p) => [p.text, p.ms]);
    const key = cfgKey(g.s);
    const prior = db.sessions.filter((x) => x.cfg === key);
    const prevBest = prior.length ? Math.max(...prior.map((x) => x.score)) : null;
    const session = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ts: Date.now(),
      cfg: key, label: cfgLabel(g.s), preset: presetOf(g.s), settings: g.s, duration: g.s.duration, score: g.score, ops, slow,
    };
    db.sessions.push(session);
    const saved = save();
    window.GHSync.autoSync(GH);
    showResult(session, prevBest, prior, saved);
    lastId = session.id;
    filter = key;
    renderHistory();
  }

  function showResult(s, prevBest, prior, saved) {
    const rate = s.score / (s.duration / 60);
    const isBest = prevBest == null || s.score > prevBest;
    const recent = prior.slice(-5);
    const avg = recent.length ? recent.reduce((a, x) => a + x.score, 0) / recent.length : null;
    const opRows = OP_KEYS.filter((k) => s.settings.ops[k]).map((k) => {
      const o = s.ops[k] || { n: 0, ms: 0 };
      return h('tr', null, [h('td', null, OPS[k].name), h('td', { class: 'num' }, o.n), h('td', { class: 'num' }, o.n ? fmtSec(o.ms / o.n) : '—')]);
    });
    const box = $('result');
    box.replaceChildren(...[
      h('div', { class: 'result-head' }, [
        h('div', null, [
          h('div', { class: 'small muted' }, 'Score'),
          h('div', { class: 'big-score' }, s.score),
          h('div', { class: 'small muted' }, s.label),
        ]),
        h('div', null, [
          isBest ? h('span', { class: 'badge-best' }, prevBest == null ? 'First session at these settings' : `New best (previous ${prevBest})`)
            : h('span', { class: 'small muted' }, `Best at these settings: ${prevBest}`),
        ]),
      ]),
      h('div', { class: 'mini-stats' }, [
        h('div', null, [h('b', null, rate.toFixed(1)), h('span', null, 'problems per minute')]),
        h('div', null, [h('b', null, s.score ? fmtSec((s.duration * 1000) / s.score) : '—'), h('span', null, 'average per problem')]),
        h('div', null, [h('b', null, avg == null ? '—' : avg.toFixed(1)), h('span', null, recent.length ? `average of your previous ${recent.length} at these settings` : 'no earlier sessions at these settings')]),
      ]),
      h('div', { class: 'setup-grid' }, [
        h('div', null, [h('h3', { style: 'font-size:1rem' }, 'By operation'),
          h('table', { class: 'log-table' }, [h('thead', null, h('tr', null, [h('th', null, 'Operation'), h('th', { class: 'num' }, 'Solved'), h('th', { class: 'num' }, 'Avg time')])), h('tbody', null, opRows)])]),
        h('div', null, [h('h3', { style: 'font-size:1rem' }, 'Slowest problems'),
          s.slow.length ? h('table', { class: 'log-table' }, h('tbody', null, s.slow.map(([t, ms]) => h('tr', null, [h('td', { class: 'mono' }, t), h('td', { class: 'num' }, fmtSec(ms))]))))
            : h('p', { class: 'small muted' }, 'No problems solved.')]),
      ]),
      saved ? null : h('p', { class: 'small bad' }, 'This browser blocked storage, so the session was not saved.'),
      h('p', { class: 'small muted gh-inline', 'data-path': GH.path }, window.GHSync.ready() ? 'GitHub backup: syncing…' : 'GitHub backup is off. Connect it under Your sessions.'),
      h('div', { class: 'btn-row', style: 'margin-top:1.2rem' }, [
        h('button', { class: 'btn btn-primary', type: 'button', id: 'again-btn', onclick: start }, 'Play again'),
        h('button', { class: 'btn', type: 'button', onclick: () => { $('result').hidden = true; $('setup').hidden = false; } }, 'Change settings'),
        h('span', { class: 'small muted', style: 'align-self:center' }, [h('kbd', null, 'Enter'), ' plays again']),
      ]),
    ].filter(Boolean));
    $('arena').hidden = true; box.hidden = false;
    $('again-btn').focus({ preventScroll: true });
    box.scrollIntoView({ block: 'start' });
  }

  /* ---------- history ---------- */
  let filter = null, lastId = null;

  function renderHistory() {
    const all = db.sessions;
    const groups = new Map();
    all.forEach((s) => { const g = groups.get(s.cfg) || { label: s.label, n: 0 }; g.label = s.label; g.n++; groups.set(s.cfg, g); });
    if (filter == null) filter = groups.has(cfgKey(settings)) ? cfgKey(settings) : 'all';
    if (filter !== 'all' && !groups.has(filter)) filter = 'all';

    const sel = $('hist-filter');
    sel.replaceChildren(
      h('option', { value: 'all' }, `All settings (${all.length})`),
      ...[...groups.entries()].map(([k, g]) => h('option', { value: k }, `${g.label} (${g.n})`)),
    );
    sel.value = filter;

    const rows = filter === 'all' ? all : all.filter((s) => s.cfg === filter);
    const val = filter === 'all' ? (s) => +(s.score / (s.duration / 60)).toFixed(1) : (s) => s.score;
    const vals = rows.map(val);
    const last5 = vals.slice(-5);
    const tile = (v, label, sub) => h('div', { class: 'stat' }, [h('div', { class: 'stat-value' }, v), h('div', { class: 'stat-label' }, label), sub ? h('div', { class: 'stat-sub muted' }, sub) : null]);
    const unit = filter === 'all' ? 'per minute' : 'problems';
    $('hist-stats').replaceChildren(
      tile(rows.length, 'Sessions', rows.length ? 'since ' + new Date(rows[0].ts).toLocaleDateString() : 'none yet'),
      tile(vals.length ? Math.max(...vals) : '—', 'Best', unit),
      tile(last5.length ? (last5.reduce((a, b) => a + b, 0) / last5.length).toFixed(1) : '—', 'Average of last 5', unit),
      tile(vals.length ? vals[vals.length - 1] : '—', 'Latest', rows.length ? fmtDate(rows[rows.length - 1].ts) : ''),
    );

    $('chart-title').textContent = filter === 'all' ? 'Problems per minute by session (all settings)' : 'Score by session';
    lineChart($('hist-chart'), rows.map((s) => ({ y: val(s), tip: fmtDate(s.ts) + ' · ' + s.label })), {
      label: $('chart-title').textContent, empty: 'Finish a session to start your trend line.',
    });

    const tbl = $('hist-table');
    if (!rows.length) { tbl.replaceChildren(h('p', { class: 'small muted', style: 'margin:0' }, 'No sessions saved yet.')); return; }
    tbl.replaceChildren(h('table', { class: 'log-table' }, [
      h('thead', null, h('tr', null, [
        h('th', null, 'When'), h('th', null, 'Settings'), h('th', { class: 'num' }, 'Score'), h('th', { class: 'num' }, '/min'),
        ...OP_KEYS.map((k) => h('th', { class: 'num', title: OPS[k].name + ': average seconds per problem' }, OPS[k].sym + ' avg')), h('th', null, ''),
      ])),
      h('tbody', null, rows.slice().reverse().map((s) => h('tr', { class: s.id === lastId ? 'is-new' : '' }, [
        h('td', { style: 'white-space:nowrap' }, fmtDate(s.ts)),
        h('td', null, s.label),
        h('td', { class: 'num' }, h('strong', null, s.score)),
        h('td', { class: 'num' }, (s.score / (s.duration / 60)).toFixed(1)),
        ...OP_KEYS.map((k) => h('td', { class: 'num' }, s.ops[k] && s.ops[k].n ? (s.ops[k].ms / s.ops[k].n / 1000).toFixed(2) : '—')),
        h('td', null, h('button', { class: 'icon-btn', type: 'button', title: 'Delete this session', 'aria-label': 'Delete session from ' + fmtDate(s.ts), onclick: (e) => twoStep(e.currentTarget, '✕', 'Delete?', () => {
          forget([s.id]); db.sessions = db.sessions.filter((x) => x.id !== s.id); changed(); renderHistory();
        }) }, '✕')),
      ]))),
    ]));
  }

  // Inline confirmation instead of a browser dialog: the first click arms the button, the second acts.
  function twoStep(btn, idle, armed, act) {
    if (btn.dataset.armed) { act(); return; }
    btn.dataset.armed = '1'; btn.textContent = armed;
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = idle; } }, 3000);
  }

  function msg(text) { const m = $('backup-msg'); m.textContent = text; m.hidden = false; }

  function toCSV() {
    const head = ['date', 'settings', 'duration_s', 'score', 'per_minute', ...OP_KEYS.flatMap((k) => [k + '_n', k + '_avg_s'])];
    const esc = (v) => (/[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : v);
    return [head.join(',')].concat(db.sessions.map((s) => [
      new Date(s.ts).toISOString(), s.label, s.duration, s.score, (s.score / (s.duration / 60)).toFixed(2),
      ...OP_KEYS.flatMap((k) => { const o = s.ops[k]; return o && o.n ? [o.n, (o.ms / o.n / 1000).toFixed(3)] : [0, '']; }),
    ].map(esc).join(','))).join('\n');
  }

  /* ---------- wire up ---------- */
  $('start-btn').addEventListener('click', start);
  $('answer').addEventListener('input', onInput);
  $('quit-btn').addEventListener('click', quit);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && game) { e.preventDefault(); quit(); }
    else if (e.key === 'Enter' && !game && !$('result').hidden && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) { e.preventDefault(); start(); }
  });
  $('hist-filter').addEventListener('change', (e) => { filter = e.target.value; renderHistory(); });
  $('export-json').addEventListener('click', () => download('speed-arithmetic-sessions.json', JSON.stringify(db, null, 2)));
  $('export-csv').addEventListener('click', () => download('speed-arithmetic-sessions.csv', toCSV(), 'text/csv'));
  $('import-json').addEventListener('change', (e) => readJSONFile(e.target, (err, data) => {
    if (err || !data || !Array.isArray(data.sessions)) return msg('That file is not a sessions export.');
    const have = new Set(db.sessions.map((s) => s.id));
    const gone = new Set(db.deleted);
    const add = data.sessions.filter((s) => s && s.id && !have.has(s.id) && !gone.has(s.id) && typeof s.score === 'number' && s.cfg && s.ops);
    db.sessions = db.sessions.concat(add).sort((a, b) => a.ts - b.ts);
    changed(); filter = null; renderHistory();
    msg(`Imported ${add.length} new session${add.length === 1 ? '' : 's'}.`);
  }));
  $('clear-all').addEventListener('click', (e) => twoStep(e.currentTarget, 'Delete all sessions', 'Click again to delete all', () => {
    forget(db.sessions.map((s) => s.id)); db.sessions = []; changed(); filter = null; renderHistory(); msg('All sessions deleted.');
    e.currentTarget.textContent = 'Delete all sessions'; delete e.currentTarget.dataset.armed;
  }));

  renderSetup();
  renderHistory();
  window.GHSync.panel($('gh-panel'), GH);
  window.GHSync.autoSync(GH);
})();
