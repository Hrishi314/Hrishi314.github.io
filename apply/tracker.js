/* My applications: a private tracker (this browser + optional private GitHub repo). Nothing here is part of the public site's data. */
(function () {
  'use strict';
  const A = window.AP, { h, QN, WB, money, inr, pct, fix, isNum, median } = A;
  A.subnav('index.html');
  document.querySelectorAll('.qn-date').forEach((e) => (e.textContent = (QN.meta.scraped || '').slice(0, 10)));
  const root = document.getElementById('tracker');

  const STATUSES = [['Researching', 'c-idle'], ['Preparing', 'c-info'], ['Submitted', 'c-info'], ['Interview', 'c-warn'], ['Admitted', 'c-good'], ['Waitlisted', 'c-warn'], ['Rejected', 'c-bad'], ['Withdrawn', 'c-idle']];
  const ST_CLS = Object.fromEntries(STATUSES);
  const OPEN = new Set(['Researching', 'Preparing']);
  const DOCS = ['Statement of purpose / essays', 'CV / résumé', 'Transcripts', 'Degree / provisional certificate', 'GRE / GMAT / program test', 'English test (TOEFL / IELTS / Duolingo)', 'Recommenders invited', 'Recommendations submitted', 'Application fee paid', 'Interview / video prep', 'Financial documents'];
  const ROUNDS = ['', 'Round 1', 'Round 2', 'Round 3', 'Round 4', 'Rolling', 'Priority', 'Final'];
  const PRIORITY = ['Top choice', 'High', 'Medium', 'Low'];
  const CURS = ['INR', 'USD', 'GBP', 'CAD', 'EUR', 'SGD', 'HKD', 'CHF', 'AUD'];
  const ui = { filter: null, editing: null, clearArm: 0 };

  /* ---------- helpers ---------- */
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = () => iso(new Date());
  const prog = (a) => (a.programId != null ? A.byId.get(a.programId) : null);
  const label = (a) => { const p = prog(a); return p ? A.short(p, true) : a.school || 'Untitled'; };
  const feeINR = (a) => (a.feeWaived || !isNum(a.fee) ? 0 : a.feeCur === 'INR' || !a.feeCur ? a.fee : WB.fx[a.feeCur] ? a.fee * WB.fx[a.feeCur] : null);
  // admit chance (0–1): the record's own estimate, else the imported plan's midpoint for the linked workbook row
  function chanceOf(a) {
    if (isNum(a.chance)) return a.chance / 100;
    const pl = A.store.plan();
    if (!pl || a.programId == null) return null;
    const row = WB.ranked.find((r) => r.qn === a.programId);
    const pr = row && pl.ranked && pl.ranked[row.key];
    return pr && pr.chance && isNum(pr.chance[0]) ? (pr.chance[0] + pr.chance[1]) / 2 : null;
  }
  const tierOf = (p) => (!isNum(p) ? null : C_TIER(p));
  const C_TIER = (p) => window.ApplyCalc.tier(p, WB.tiers);
  const TIER_CLS = { Safe: 'c-good', Target: 'c-info', Reach: 'c-warn', Ambitious: 'c-bad' };
  const docsDone = (a) => DOCS.filter((d) => a.docs && a.docs[d]).length;
  const pill = (text, cls) => h('span', { class: 'pill-s ' + cls }, text);

  // match free text like "University of Torrento" or "Stanford MS ICME" to a QuantNet program
  function guessProgram(text) {
    let t = ' ' + String(text || '').toLowerCase().replace(/[()]/g, ' ') + ' ';
    t = t.replace('torrento', 'toronto').replace('georgia tech', 'georgia institute technology').replace(' cmu ', ' carnegie mellon ').replace(' icme ', ' computational ');
    const STOP = new Set(['university', 'of', 'the', 'school', 'college', 'and', 'in', 'ms', 'msc', 'master', 'engineering', 'at']);
    const toks = (s) => s.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
    let best = null;
    for (const p of QN.programs) {
      const st = toks(p.school), pt = toks(p.program);
      const sh = st.filter((w) => t.includes(' ' + w + ' ')).length;
      if (!sh || sh < Math.min(2, st.length)) continue;
      const score = sh * 10 + pt.filter((w) => t.includes(' ' + w + ' ')).length * 3 + Math.min(3, ((p.tracker || {}).accepted || 0) / 100);
      if (!best || score > best.score) best = { p, score };
    }
    return best ? best.p : null;
  }

  /* ---------- seeding from the private plan ---------- */
  function seedFromPlan() {
    const pl = A.store.plan();
    if (!pl || !Array.isArray(pl.shortlist)) return 0;
    const have = A.store.apps();
    const used = new Set(have.map((a) => a.programId).filter((x) => x != null));
    let n = 0;
    pl.shortlist.forEach((s, i) => {
      const p = guessProgram(s.school);
      const dup = p && used.has(p.id);
      const rec = {
        id: A.store.newId('app'), kind: 'app', ts: Date.now() + i, programId: p && !dup ? p.id : null,
        school: dup || !p ? s.school + (dup ? ' (second program)' : '') : p.school, program: p && !dup ? p.program : '',
        status: 'Preparing', priority: 'High', deadline: s.deadline || '', fee: isNum(s.fee) ? s.fee : null, feeCur: 'INR', feeWaived: /waiv/i.test(String(s.fee || '')),
        lorsNeeded: s.lors ? parseInt(s.lors, 10) || null : null, lorsDone: 0, docs: {},
        notes: [s.lors ? `LoRs: ${s.lors}` : '', s.gre ? `GRE: ${s.gre}` : '', s.toefl ? `English test: ${s.toefl}` : '', s.duration ? `Duration: ${s.duration}` : ''].filter(Boolean).join('\n'),
      };
      // a deadline more than six months past is a previous cycle's date: move it to the coming cycle and say so
      if (rec.deadline && A.daysUntil(rec.deadline) < -180) {
        const d = new Date(rec.deadline + 'T00:00:00'); while (A.daysUntil(iso(d)) < -180) d.setFullYear(d.getFullYear() + 1);
        rec.notes = (rec.notes ? rec.notes + '\n' : '') + `Deadline moved from ${rec.deadline} (shortlist sheet) to the same date in the coming cycle; check it.`;
        rec.deadline = iso(d);
      }
      if (p && !dup) used.add(p.id);
      // the plan's own NYU Tandon tracker entry (submitted date and status)
      if (p && p.id === QN.timelines.programId && Array.isArray(pl.tandon) && pl.tandon[0]) {
        const ev = String(pl.tandon[0].events || '').split(';').map((x) => x.split('@')).find((x) => /Submitted/i.test(x[0]));
        if (ev) { const d = new Date(ev[1] + ' 12:00'); if (!isNaN(d)) rec.submitted = iso(d); }
        rec.status = /pending|submitted/i.test(pl.tandon[0].status) ? 'Submitted' : pl.tandon[0].status;
        rec.round = pl.tandon[0].cycle || '';
      }
      if (!have.some((a) => (a.programId != null && a.programId === rec.programId) || (a.programId == null && a.school === rec.school))) { A.store.upsert(rec); n++; }
    });
    return n;
  }

  /* ---------- render ---------- */
  function render() {
    const apps = A.store.apps().sort((a, b) => (a.ts || 0) - (b.ts || 0));
    const pl = A.store.plan();
    root.replaceChildren(...[
      ...(apps.length ? [kpis(apps), pipeline(apps), h('div', { class: 'ap-grid-2', style: 'margin-top:1rem' }, [deadlines(apps), portfolio(apps)]), timing(apps)].filter(Boolean) : [welcome(pl)]),
      editor(),
      apps.length ? appsTable(apps) : null,
      dataPanel(pl),
    ].filter(Boolean));
    A.store.sync.panel(document.getElementById('gh-panel'), A.store.spec);
  }

  function welcome(pl) {
    return h('div', { class: 'ap-card' }, [
      h('h3', null, 'Start tracking'),
      h('p', { class: 'small' }, 'Add each program you are applying to. Deadlines, documents, letters, fees and decisions are tracked here, and the page works out what is due next and what your list adds up to.'),
      h('div', { class: 'btn-row' }, [
        h('button', { class: 'btn btn-primary', type: 'button', onclick: () => { ui.editing = 'new'; render(); scrollTo('editor'); } }, 'Add an application'),
        pl ? h('button', { class: 'btn', type: 'button', onclick: () => { const n = seedFromPlan(); flash(`${n} applications added from your shortlist.`); } }, `Add my ${pl.shortlist ? pl.shortlist.length : ''} shortlisted programs`)
          : h('a', { class: 'btn', href: '#data' }, 'Import my private plan first'),
      ]),
    ]);
  }

  function kpis(apps) {
    const live = apps.filter((a) => a.status !== 'Withdrawn');
    const sub = live.filter((a) => !OPEN.has(a.status));
    const next = live.filter((a) => OPEN.has(a.status) && a.deadline && A.daysUntil(a.deadline) >= 0).sort((a, b) => a.deadline.localeCompare(b.deadline))[0];
    const adm = apps.filter((a) => a.status === 'Admitted').length, rej = apps.filter((a) => a.status === 'Rejected').length, wl = apps.filter((a) => a.status === 'Waitlisted').length;
    const fees = live.map(feeINR).filter(isNum).reduce((s, v) => s + v, 0);
    const waived = live.filter((a) => a.feeWaived).length;
    return h('div', { class: 'stat-grid' }, [
      A.statTile(live.length, 'Applications', `${apps.length - live.length ? apps.length - live.length + ' withdrawn · ' : ''}${live.filter((a) => a.priority === 'Top choice').length} top choice`),
      A.statTile(`${sub.length}/${live.length}`, 'Submitted', live.length ? `${Math.round((100 * sub.length) / live.length)}% done` : ''),
      A.statTile(next ? `${A.daysUntil(next.deadline)} d` : '—', 'Next deadline', next ? `${label(next)} · ${A.fmtDay(next.deadline)}` : 'nothing open'),
      A.statTile(`${adm} · ${wl} · ${rej}`, 'Admits · waitlists · rejects', `${sub.length - adm - wl - rej} awaiting`),
      A.statTile(inr(fees), 'Application fees', `${waived} waived`),
    ]);
  }

  function pipeline(apps) {
    return h('div', { class: 'pipeline', style: 'margin-top:1rem', role: 'group', 'aria-label': 'Filter by status' }, STATUSES.map(([s, cls]) => {
      const n = apps.filter((a) => a.status === s).length;
      return h('button', { type: 'button', class: 'pipe' + (ui.filter === s ? ' is-active' : ''), 'aria-pressed': String(ui.filter === s), onclick: () => { ui.filter = ui.filter === s ? null : s; render(); } },
        [h('b', null, n), h('span', null, [h('span', { class: 'reg ' + cls }), s])]);
    }));
  }

  function deadlines(apps) {
    const open = apps.filter((a) => OPEN.has(a.status));
    const dated = open.filter((a) => a.deadline).sort((a, b) => a.deadline.localeCompare(b.deadline));
    const undated = open.filter((a) => !a.deadline);
    return h('div', { class: 'ap-card' }, [
      h('h3', null, 'Due next'),
      dated.length ? h('ul', { class: 'deadline-list' }, dated.slice(0, 8).map((a) => {
        const d = A.daysUntil(a.deadline);
        const st = d < 0 ? ['Overdue', 'c-bad'] : d <= 7 ? ['This week', 'c-bad'] : d <= 21 ? ['Soon', 'c-warn'] : ['Upcoming', 'c-info'];
        const left = DOCS.length - docsDone(a);
        return h('li', null, [
          h('span', { class: 'days' }, d < 0 ? `${-d} d ago` : d === 0 ? 'today' : `${d} days`),
          h('span', null, [h('a', { href: '#', onclick: (e) => { e.preventDefault(); ui.editing = a.id; render(); scrollTo('editor'); } }, label(a)), h('span', { class: 'sub small muted', style: 'display:block' }, `${A.fmtDay(a.deadline)}${a.round ? ' · ' + a.round : ''} · ${left} of ${DOCS.length} checklist items left`)]),
          pill(st[0], st[1]),
        ]);
      })) : h('p', { class: 'small muted' }, 'No open applications with a deadline.'),
      undated.length ? h('p', { class: 'small muted', style: 'margin-top:0.6rem' }, `No deadline set: ${undated.map(label).join(', ')}.`) : null,
    ]);
  }

  function portfolio(apps) {
    const live = apps.filter((a) => a.status !== 'Withdrawn' && a.status !== 'Rejected');
    const withP = live.map((a) => ({ a, p: a.status === 'Admitted' ? 1 : chanceOf(a) })).filter((x) => isNum(x.p));
    const card = [h('h3', null, 'What your list adds up to')];
    if (!withP.length) {
      card.push(h('p', { class: 'small muted' }, 'Add an admit-chance estimate to each application (or import your private plan, which has them) to see expected admits, the chance of at least one admit, and your reach / target / safe balance.'));
      return h('div', { class: 'ap-card' }, card);
    }
    const exp = withP.reduce((s, x) => s + x.p, 0);
    const none = withP.reduce((s, x) => s * (1 - x.p), 1);
    const tiers = {}; withP.forEach((x) => { const t = x.p === 1 ? 'Admitted' : tierOf(x.p); tiers[t] = (tiers[t] || 0) + 1; });
    const bars = h('div');
    A.chart.bars(bars, ['Admitted', 'Safe', 'Target', 'Reach', 'Ambitious'].filter((t) => tiers[t]).map((t) => ({ label: t, value: tiers[t], cls: t === 'Admitted' ? 'c-good' : TIER_CLS[t], text: `${tiers[t]}` })), { max: withP.length });
    const safeish = (tiers.Safe || 0) + (tiers.Target || 0) + (tiers.Admitted || 0);
    card.push(
      h('div', { class: 'kv' }, [[fix(exp, 1), 'Expected admits'], [pct((1 - none) * 100), 'Chance of at least one admit'], [withP.length, 'Applications with an estimate']].map(([v, l]) => h('div', null, [h('b', null, v), h('span', null, l)]))),
      bars,
      h('ul', { class: 'obs' }, [
        safeish < 2 ? h('li', null, [h('strong', null, 'Add safer options: '), `only ${safeish} application${safeish === 1 ? ' is' : 's are'} target or safer. Most advisers suggest at least two or three.`]) : h('li', null, [h('strong', null, 'Balanced: '), `${safeish} target-or-safer applications back up your reaches.`]),
        h('li', null, 'Assumes decisions are independent. They are not (the same profile is judged everywhere), so treat "at least one" as optimistic.'),
      ]),
      h('p', { class: 'ap-note' }, `Tiers by chance: safe ≥ ${pct(WB.tiers.safe * 100)}, target ≥ ${pct(WB.tiers.target * 100)}, reach ≥ ${pct(WB.tiers.reach * 100)}, ambitious below. Estimates come from your own entries or the private plan; they are never published.`),
    );
    return h('div', { class: 'ap-card' }, card);
  }

  // decision-timing estimate from QuantNet tracker timelines (available for the program the timelines cover)
  function timing(apps) {
    const T = QN.timelines;
    const mine = apps.filter((a) => a.programId === T.programId && a.submitted && ['Submitted', 'Interview'].includes(a.status));
    if (!mine.length) return null;
    const days = T.entries.map((e) => {
      const s = e.events.find((x) => x[0] === 'Submitted'), d = e.events.filter((x) => /Accepted|Rejected|Waitlisted/.test(x[0])).sort((x, y) => x[1].localeCompare(y[1]))[0];
      return s && d ? Math.round((new Date(d[1]) - new Date(s[1])) / 864e5) : null;
    }).filter((d) => isNum(d) && d >= 0 && d < 300).sort((a, b) => a - b);
    return h('div', { class: 'ap-card', style: 'margin-top:1rem' }, mine.map((a) => {
      const since = Math.floor((Date.now() - new Date(a.submitted + 'T00:00:00')) / 864e5);
      const share = days.filter((d) => d <= since).length / days.length;
      const at = (q) => { const d = days[Math.min(days.length - 1, Math.floor(q * (days.length - 1)))]; const x = new Date(a.submitted + 'T00:00:00'); x.setDate(x.getDate() + d); return iso(x); };
      const later = days.filter((d) => d > since);
      const condMed = later.length ? later[Math.floor(later.length / 2)] : null;
      const condDate = condMed != null ? (() => { const x = new Date(a.submitted + 'T00:00:00'); x.setDate(x.getDate() + condMed); return iso(x); })() : null;
      const box = h('div');
      const bins = []; for (let d = 0; d < 120; d += 7) bins.push({ label: `days ${d}–${d + 6}`, short: String(d), n: days.filter((x) => x >= d && x < d + 7).length, cls: d + 7 <= since ? 'c-idle' : 'c-a' });
      bins.push({ label: '120+ days', short: '120+', n: days.filter((x) => x >= 120).length, cls: 'c-a' });
      A.chart.hist(box, bins, { unit: 'decisions', xLabel: 'Days from submission to first decision (grey: already passed for you)', height: 200 });
      return h('div', null, [
        h('h3', null, `When will ${label(a)} decide?`),
        h('div', { class: 'kv' }, [[`${since} days`, `since you submitted (${A.fmtDay(a.submitted)})`], [pct(share * 100), 'of tracker applicants had heard by this point'],
          [condDate ? A.fmtDay(condDate) : '—', 'Median date, given no decision yet'], [A.fmtDay(at(0.8)), '80% of all decisions by']].map(([v, l]) => h('div', null, [h('b', null, v), h('span', null, l)]))),
        box,
        h('p', { class: 'ap-note' }, `From ${days.length} QuantNet tracker timelines with both dates. Self-reported, so treat it as a rough guide.`),
      ]);
    }));
  }

  /* ---------- table ---------- */
  function appsTable(apps) {
    const rows = ui.filter ? apps.filter((a) => a.status === ui.filter) : apps;
    const tbl = h('div', { class: 'table-scroll' });
    const cols = [
      { label: 'Program', cls: 'col-prog', get: (a) => label(a), fmt: (v, a) => { const p = prog(a); return h('span', null, [h('strong', null, p ? h('a', { href: A.programURL(p.id) }, a.school) : a.school || 'Untitled'), h('span', { class: 'sub' }, [a.program || '', a.priority ? ` · ${a.priority}` : ''])]); } },
      { label: 'Status', get: (a) => STATUSES.findIndex((s) => s[0] === a.status), fmt: (v, a) => {
        const s = h('select', { class: 'inline-select', 'aria-label': 'Status' }, STATUSES.map(([x]) => h('option', { value: x, selected: x === a.status }, x)));
        s.addEventListener('change', () => { const upd = Object.assign({}, a, { status: s.value }); if (s.value === 'Submitted' && !a.submitted) upd.submitted = today(); if (['Admitted', 'Rejected', 'Waitlisted'].includes(s.value) && !a.decisionDate) upd.decisionDate = today(); A.store.upsert(upd); });
        return h('span', { style: 'white-space:nowrap' }, [h('span', { class: 'reg ' + (ST_CLS[a.status] || 'c-idle') }), s]);
      } },
      { label: 'Deadline', get: (a) => a.deadline || null, fmt: (v, a) => (v ? h('span', null, [A.fmtDay(v), h('span', { class: 'sub' }, OPEN.has(a.status) ? (A.daysUntil(v) < 0 ? `${-A.daysUntil(v)} days ago` : `in ${A.daysUntil(v)} days`) : a.round || '')]) : '') },
      { label: 'Submitted', get: (a) => a.submitted || null, fmt: (v) => (v ? A.fmtDay(v) : '') },
      { label: 'Checklist', num: true, get: (a) => docsDone(a), fmt: (v) => h('span', { style: 'white-space:nowrap' }, [h('span', { class: 'docbar' }, h('i', { style: `width:${(100 * v) / DOCS.length}%` })), `${v}/${DOCS.length}`]) },
      { label: 'Letters', num: true, get: (a) => (a.lorsNeeded ? (a.lorsDone || 0) / a.lorsNeeded : null), fmt: (v, a) => (a.lorsNeeded ? `${a.lorsDone || 0}/${a.lorsNeeded}` : '') },
      { label: 'Fee', num: true, get: feeINR, fmt: (v, a) => (a.feeWaived ? pill('Waived', 'c-good') : isNum(a.fee) ? money(a.fee, a.feeCur || 'INR') : '') },
      { label: 'Chance', num: true, get: chanceOf, fmt: (v, a) => (isNum(v) ? h('span', null, [pct(v * 100), h('span', { class: 'sub' }, isNum(a.chance) ? tierOf(v) : `${tierOf(v)} · plan`)]) : '') },
      { label: 'Decision', get: (a) => a.decisionDate || null, fmt: (v, a) => (['Admitted', 'Rejected', 'Waitlisted'].includes(a.status) ? h('span', null, [pill(a.status, ST_CLS[a.status]), h('span', { class: 'sub' }, [v ? A.fmtDay(v) : '', a.scholarship ? ` · ${a.scholarship}` : ''])]) : a.interview ? h('span', { class: 'sub' }, `Interview ${A.fmtDay(a.interview)}`) : '') },
      { label: '', sortable: false, get: (a) => a.id, fmt: (id, a) => h('span', { class: 'btn-row', style: 'flex-wrap:nowrap' }, [
        a.portal ? h('a', { class: 'btn btn-sm', href: a.portal, target: '_blank', rel: 'noopener', title: 'Application portal' }, 'Portal ↗') : null,
        h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { ui.editing = id; render(); scrollTo('editor'); } }, 'Edit'),
      ]) },
    ];
    A.table(tbl, cols, rows, { sort: [2, 1], compact: true, empty: 'No applications with this status.' });
    return h('div', { class: 'ap-card', style: 'margin-top:1rem' }, [
      h('div', { class: 'detail-head' }, [h('h3', null, ui.filter ? `${ui.filter} (${rows.length})` : `All applications (${rows.length})`), h('div', { class: 'btn-row' }, [
        ui.filter ? h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { ui.filter = null; render(); } }, 'Show all') : null,
        A.store.plan() ? h('button', { class: 'btn btn-sm', type: 'button', title: 'Adds shortlisted programs that are not in the tracker yet', onclick: () => { const n = seedFromPlan(); flash(n ? `${n} added from your shortlist.` : 'Every shortlisted program is already here.'); } }, 'Add from shortlist') : null,
        h('button', { class: 'btn btn-sm btn-primary', type: 'button', onclick: () => { ui.editing = 'new'; render(); scrollTo('editor'); } }, 'Add application'),
      ])]),
      tbl,
    ]);
  }

  /* ---------- editor ---------- */
  function editor() {
    if (!ui.editing) return h('div', { id: 'editor' });
    const isNew = ui.editing === 'new';
    const a = isNew ? { id: A.store.newId('app'), kind: 'app', status: 'Researching', priority: 'High', feeCur: 'INR', docs: {}, lorsDone: 0 } : Object.assign({ docs: {} }, A.store.get(ui.editing));
    const f = {};
    const field = (k, labelText, type, attrs) => { f[k] = h('input', Object.assign({ type: type || 'text', value: a[k] == null ? '' : a[k] }, attrs || {})); return h('label', null, [labelText, f[k]]); };
    const select = (k, labelText, opts) => { f[k] = h('select', null, opts.map((o) => h('option', { value: o, selected: (a[k] || '') === o }, o || '—'))); return h('label', null, [labelText, f[k]]); };
    const listId = 'prog-list';
    const pick = h('input', { type: 'text', list: listId, placeholder: 'Type to search 131 programs, or enter any school', value: prog(a) ? A.name(prog(a)) : a.school ? a.school + (a.program ? ' — ' + a.program : '') : '' });
    const hint = h('p', { class: 'ap-note wide' });
    const showHint = () => {
      const p = QN.programs.find((q) => A.name(q) === pick.value);
      if (!p) { hint.textContent = pick.value ? 'Not in the QuantNet list: saved as a custom entry.' : ''; return; }
      const row = WB.ranked.find((r) => r.qn === p.id);
      hint.replaceChildren(...[p.deadlines ? `QuantNet deadlines: ${p.deadlines}.` : '', row && (row.fee || row.feeText) ? ` Workbook fee: ${isNum(row.fee) ? money(row.fee, row.cur) : row.feeText}.` : '', row && row.lors ? ` Letters: ${row.lors}.` : '', row && row.test ? ` Test: ${row.test}.` : ''].filter(Boolean));
    };
    pick.addEventListener('input', showHint);
    showHint();
    const docs = h('div', { class: 'checks' }, DOCS.map((d) => { const c = h('input', { type: 'checkbox', checked: !!a.docs[d], 'data-doc': d }); return h('label', null, [c, d]); }));
    const waived = h('input', { type: 'checkbox', checked: !!a.feeWaived });
    const status = h('p', { class: 'small muted', role: 'status' });
    function save() {
      const out = Object.assign({}, a);
      const p = QN.programs.find((q) => A.name(q) === pick.value);
      if (p) { out.programId = p.id; out.school = p.school; out.program = p.program; }
      else { const [sc, ...pr] = pick.value.split(' — '); out.programId = null; out.school = sc.trim(); out.program = pr.join(' — ').trim(); }
      if (!out.school) { status.textContent = 'Enter a program or school first.'; return; }
      for (const k in f) { const v = f[k].value.trim(); out[k] = f[k].type === 'number' ? (v === '' ? null : parseFloat(v)) : v; }
      out.feeWaived = waived.checked;
      out.docs = {}; docs.querySelectorAll('input[data-doc]').forEach((c) => { if (c.checked) out.docs[c.dataset.doc] = true; });
      if (out.status !== 'Researching' && out.status !== 'Preparing' && !out.submitted && out.status !== 'Withdrawn') out.submitted = today();
      A.store.upsert(out);
      ui.editing = null;
      render();
      flash(isNew ? `Added ${label(out)}.` : `Saved ${label(out)}.`);
    }
    let delArm = 0;
    const delBtn = isNew ? null : h('button', { class: 'btn btn-sm', type: 'button', onclick: () => {
      if (Date.now() - delArm > 4000) { delArm = Date.now(); delBtn.textContent = 'Click again to delete'; return; }
      A.store.remove(a.id); ui.editing = null; render(); flash('Application deleted.');
    } }, 'Delete');
    return h('div', { class: 'ap-card detail', id: 'editor' }, [
      h('h3', null, isNew ? 'Add an application' : `Edit: ${label(a)}`),
      h('datalist', { id: listId }, QN.programs.map((p) => h('option', { value: A.name(p) }))),
      h('div', { class: 'edit-grid' }, [
        h('label', { class: 'wide' }, ['Program', pick]), hint,
        select('status', 'Status', STATUSES.map((s) => s[0])), select('priority', 'Priority', PRIORITY), select('round', 'Round / cycle', ROUNDS.includes(a.round || '') ? ROUNDS : ROUNDS.concat(a.round)),
        field('deadline', 'Deadline', 'date'), field('submitted', 'Submitted on', 'date'), field('interview', 'Interview date', 'date'), field('decisionDate', 'Decision date', 'date'),
        field('fee', 'Application fee', 'number', { step: 'any', min: 0 }), select('feeCur', 'Fee currency', CURS),
        h('label', { style: 'flex-direction:row;align-items:center;gap:0.4rem;margin-top:1.2rem' }, [waived, 'Fee waived']),
        field('lorsNeeded', 'Letters needed', 'number', { min: 0, step: 1 }), field('lorsDone', 'Letters submitted', 'number', { min: 0, step: 1 }),
        field('chance', 'My admit-chance estimate (%)', 'number', { min: 0, max: 100, step: 1, placeholder: 'from plan if empty' }),
        field('scholarship', 'Scholarship / funding offered'), field('portal', 'Portal link', 'url', { placeholder: 'https://' }),
        h('label', { class: 'wide' }, ['Checklist', docs]),
        h('label', { class: 'wide' }, ['Notes (never put passwords here)', (f.notes = h('textarea', null, a.notes || ''))]),
      ]),
      h('div', { class: 'btn-row', style: 'margin-top:0.9rem' }, [
        h('button', { class: 'btn btn-primary', type: 'button', onclick: save }, isNew ? 'Add' : 'Save'),
        h('button', { class: 'btn', type: 'button', onclick: () => { ui.editing = null; render(); } }, 'Cancel'),
        delBtn,
      ]),
      status,
    ]);
  }

  /* ---------- data, privacy and sync ---------- */
  function dataPanel(pl) {
    const planInput = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    const backupInput = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    const readFile = (input, fn) => input.addEventListener('change', () => {
      const file = input.files && input.files[0]; if (!file) return;
      const r = new FileReader();
      r.onload = () => { try { fn(JSON.parse(r.result)); } catch (e) { flash(e.message || 'Could not read that file.', true); } input.value = ''; };
      r.readAsText(file);
    });
    readFile(planInput, (d) => { A.store.importPlan(d); flash('Private plan imported. Admit chances, scholarships and the full scores are now available on every page in this browser.'); });
    readFile(backupInput, (d) => { A.store.importAll(d); flash('Backup merged.'); });
    const clearBtn = h('button', { class: 'btn btn-sm', type: 'button', onclick: () => {
      if (Date.now() - ui.clearArm > 4000) { ui.clearArm = Date.now(); clearBtn.textContent = 'Click again to erase this browser\'s copy'; return; }
      A.store.spec.getDb().sessions.slice().forEach((r) => A.store.remove(r.id)); ui.clearArm = 0; flash('Local data erased. A connected GitHub copy is not touched until the next sync, which will record the deletions.');
    } }, 'Erase local data');
    return h('div', { class: 'ap-card', id: 'data', style: 'margin-top:1rem; scroll-margin-top:84px' }, [
      h('h3', null, 'Your data and privacy'),
      h('p', { class: 'small' }, 'The public website carries only program data, statistics and the calculators. Your tracker, your private plan (profile, admit-chance and scholarship estimates, notes) and your edited assumptions are stored in this browser\'s local storage, and in a private GitHub repository if you connect one below. Nothing is sent anywhere else.'),
      h('div', { class: 'kv' }, [
        [pl ? `Loaded · built ${pl.built || '?'}` : 'Not loaded', 'Private plan'],
        [A.store.apps().length, 'Applications in this browser'],
        [A.store.sync.ready() ? 'Connected' : 'Off', 'Private GitHub backup'],
      ].map(([v, l]) => h('div', null, [h('b', null, v), h('span', null, l)]))),
      h('div', { class: 'btn-row' }, [
        h('button', { class: 'btn btn-sm btn-primary', type: 'button', onclick: () => planInput.click() }, pl ? 'Re-import private plan' : 'Import private plan'),
        h('button', { class: 'btn btn-sm', type: 'button', onclick: () => A.store.exportAll() }, 'Download backup'),
        h('button', { class: 'btn btn-sm', type: 'button', onclick: () => backupInput.click() }, 'Restore / merge backup'),
        clearBtn, planInput, backupInput,
      ]),
      h('p', { class: 'ap-note' }, 'The private plan file is generated on your computer by the build script (Quantnet/data/private/my-application-plan.json) and is never part of the website repository.'),
      h('div', { id: 'gh-panel', style: 'margin-top:1rem' }),
    ]);
  }

  function flash(msg, bad) {
    let el = document.getElementById('ap-flash');
    if (!el) { el = h('div', { id: 'ap-flash', class: 'ap-toast', role: 'status' }); document.body.append(el); }
    el.textContent = msg; el.classList.toggle('is-bad', !!bad); el.hidden = false;
    clearTimeout(flash.t); flash.t = setTimeout(() => (el.hidden = true), 5000);
  }
  function scrollTo(id) { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

  render();
  A.store.onChange(() => { if (!ui.editing) render(); });
  A.store.sync.autoSync(A.store.spec);
  if (location.hash === '#data') setTimeout(() => scrollTo('data'), 50);
})();
