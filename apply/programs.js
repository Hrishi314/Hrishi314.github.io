/* Program explorer: filterable table of every QuantNet program, a detail view with history charts, and a compare view. */
(function () {
  'use strict';
  const A = window.AP, { h, QN, WB, money, pct, fix, int, isNum } = A;
  const C = window.ApplyCalc;
  A.subnav('programs.html');
  document.querySelectorAll('.qn-date').forEach((e) => (e.textContent = (QN.meta.scraped || '').slice(0, 10)));

  const REGIONS = ['United States', 'UK & Europe', 'Canada', 'Asia & Australia', 'Rest of World'];
  const state = { q: '', regions: new Set(), ranked: false, outcomes: false, compare: [], sel: null };
  const P = QN.programs;

  // links from QuantNet id to workbook rows
  const wbBy = {};
  for (const [g, rows] of Object.entries({ ranked: WB.ranked, roi: WB.roi, master: WB.master })) rows.forEach((r) => { if (r.qn != null) (wbBy[r.qn] = wbBy[r.qn] || {})[g] = r; });

  // derived per-program figures
  const sTU = (p) => { const s = A.salaryUSD(p), t = A.tuitionUSD(p); return isNum(s) && isNum(t) && t > 0 ? s / t : null; };
  const appsGrowth = (p) => { const g = A.growth((QN.history[p.id] || {}).apps, 5); return g ? g.cagr : null; };
  // total cost and expected loan, at the current cost assumptions (shared with the Costs page)
  let S = A.assumptions(), PLAN = A.store.plan();
  const costMemo = new Map();
  const cost = (p) => { if (!costMemo.has(p.id)) costMemo.set(p.id, A.costOf(p, S, PLAN)); return costMemo.get(p.id); };
  const costNote = (c) => (c.source === 'workbook'
    ? `From the workbook's Ranked_Programs and Funding_Loan sheets at your current assumptions${c.private ? ', less your private scholarship estimate' : ''}.`
    : `Estimate: QuantNet tuition plus the workbook's living cost for ${c.city}, over ${c.months} months (the typical length of the workbook's programs in this region). This program is not in the workbook, so no scholarship is counted.`);
  const rankLabel = (p) => (p.rank ? `${p.rankType && /UK/.test(p.rankType) ? 'UK' : 'US'} #${p.rank}` : '');
  // [year, % share] for the latest year both series report
  const latestShare = (a, b) => { if (!a || !b) return null; for (let i = a.length - 1; i >= 0; i--) { const o = b.find((x) => x[0] === a[i][0]); if (o && a[i][1] + o[1] > 0) return [a[i][0], (100 * a[i][1]) / (a[i][1] + o[1])]; } return null; };

  /* ---------- filters ---------- */
  const rc = document.getElementById('region-chips');
  function drawChips() {
    rc.replaceChildren(...REGIONS.map((r) => {
      const n = P.filter((p) => p.region === r).length;
      return h('button', { type: 'button', class: 'chip' + (state.regions.has(r) ? ' is-active' : ''), 'aria-pressed': String(state.regions.has(r)),
        onclick: () => { state.regions.has(r) ? state.regions.delete(r) : state.regions.add(r); drawChips(); drawTable(); } }, [h('span', { class: 'reg ' + A.regionCls(r) }), `${r} (${n})`]);
    }));
  }
  document.getElementById('q').addEventListener('input', (e) => { state.q = e.target.value.trim().toLowerCase(); drawTable(); });
  document.getElementById('only-ranked').addEventListener('change', (e) => { state.ranked = e.target.checked; drawTable(); });
  document.getElementById('only-outcomes').addEventListener('change', (e) => { state.outcomes = e.target.checked; drawTable(); });

  const filtered = () => P.filter((p) =>
    (!state.regions.size || state.regions.has(p.region)) && (!state.ranked || p.rank) && (!state.outcomes || isNum(p.base)) &&
    (!state.q || (p.school + ' ' + p.program).toLowerCase().includes(state.q)));

  /* ---------- table ---------- */
  let tbl = null;
  const cols = [
    { label: '', sortable: false, get: (p) => p.id, fmt: (id) => h('input', { type: 'checkbox', 'aria-label': 'Compare', checked: state.compare.includes(id),
      onclick: (e) => { e.stopPropagation(); toggleCompare(id); } }) },
    { label: 'Program', cls: 'col-prog', get: (p) => p.school, fmt: (v, p) => h('span', null, [h('span', { class: 'reg ' + A.regionCls(p.region) }), h('strong', null, p.school), h('span', { class: 'sub' }, p.program)]) },
    { label: 'Rank', num: true, title: `QuantNet ranking: US list ${(QN.meta.rankEditions || {}).US || ''} edition, UK list ${(QN.meta.rankEditions || {}).UK || ''} edition`, get: (p) => p.rank, sortGet: (p) => (p.rank ? p.rank + (/UK/.test(p.rankType || '') ? 1000 : 0) : null), fmt: (v, p) => rankLabel(p) },
    { label: 'Accept', num: true, title: 'Official acceptance rate, latest year', get: (p) => p.accept, fmt: (v) => pct(v, 1) },
    { label: 'Class', num: true, get: (p) => p.classSize, fmt: int },
    { label: 'Emp. 3 mo', num: true, title: 'Employed 3 months after graduation', get: (p) => p.emp3, fmt: (v) => pct(v) },
    { label: 'Base salary', num: true, get: (p) => A.salaryUSD(p) || p.base, fmt: (v, p) => money(p.base, p.salaryCur, true) },
    { label: 'Tuition', num: true, get: (p) => A.tuitionUSD(p) || p.tuition, fmt: (v, p) => money(p.tuition, p.tuitionCur, true) },
    { label: 'Total cost', num: true, cls: 'col-money', title: 'Tuition + living for the whole program, in USD. ≈ marks an estimate: QuantNet tuition plus the workbook\'s living cost for the city, over the typical program length for the region.',
      get: (p) => (cost(p) || {}).totalUSD, fmt: (v, p) => { const c = cost(p); return c ? h('span', { title: costNote(c) }, [(c.source === 'estimate' ? '≈ ' : '') + money(v, 'USD', true), h('span', { class: 'sub' }, c.months + ' months')]) : ''; } },
    { label: 'Expected loan', num: true, cls: 'col-money', title: 'Total cost in rupees, less own funds (and your expected scholarship, when your plan is imported). The EMI uses the loan terms on the Costs page.',
      get: (p) => (cost(p) || {}).loanINR, fmt: (v, p) => { const c = cost(p); return c ? h('span', null, [A.inr(v), h('span', { class: 'sub' }, 'EMI ' + A.inr(c.emi.L) + '/mo')]) : ''; } },
    { label: 'Salary ÷ tuition', num: true, title: 'First-year base salary divided by program tuition (USD)', get: sTU, fmt: (v) => (isNum(v) ? v.toFixed(2) + '×' : '') },
    { label: 'Apps growth', num: true, title: 'Annual growth in applications over the last 5 reported years', get: appsGrowth, fmt: (v) => (isNum(v) ? (v > 0 ? '+' : '') + v.toFixed(0) + '%/yr' : '') },
    { label: 'Tracker admit', num: true, title: 'Self-reported on the QuantNet tracker: admitted (accepted or enrolled) ÷ (admitted + rejected), over the last 3 cycles when they hold 10+ decisions, else all cycles; n = decisions. Applicants who post results are stronger than average, so this runs above the official rate.', get: (p) => (A.trackerRate(p) || {}).rate,
      fmt: (v, p) => { const t = A.trackerRate(p); return t ? h('span', { title: t.scope }, [pct(t.rate), h('span', { class: 'sub' }, 'n=' + t.n + (t.scope === 'all cycles' ? ' · all' : ''))]) : ''; } },
    { label: 'Rating', num: true, title: 'Average review rating on QuantNet; the sub-label gives the share of reviewers who would recommend the program, where stated', get: (p) => p.rating, fmt: (v, p) => (isNum(v) ? h('span', null, [v.toFixed(2), h('span', { class: 'sub' }, (p.reviews || 0) + ' reviews' + (p.rv && isNum(p.rv.recommendPct) && p.rv.recommendN >= 5 ? ` · ${Math.round(p.rv.recommendPct)}% rec.` : ''))]) : '') },
  ];
  function drawTable() {
    const rows = filtered();
    document.getElementById('count').textContent = `${rows.length} of ${P.length} programs`;
    const opts = { sort: [2, 1], rowAttrs: (p) => ({ class: 'is-click' + (state.sel === p.id ? ' is-sel' : ''), onclick: () => select(p.id, true) }), empty: 'No programs match these filters.' };
    if (!tbl) tbl = A.table(document.getElementById('prog-table'), cols, rows, opts);
    else tbl.redraw(rows);
  }

  /* ---------- detail ---------- */
  function select(id, scroll) {
    state.sel = id;
    history.replaceState(null, '', '#p=' + id);
    drawTable();
    drawDetail(scroll);
  }
  function kv(items) { return h('div', { class: 'kv' }, items.filter((x) => x && x[1] != null && x[1] !== '—' && x[1] !== '').map(([label, val, sub]) => h('div', null, [h('b', null, val), h('span', null, label + (sub ? ' · ' + sub : ''))]))); }

  function drawDetail(scroll) {
    const el = document.getElementById('detail');
    const p = A.byId.get(state.sel);
    if (!p) { el.hidden = true; return; }
    const hist = QN.history[p.id] || {};
    const t = p.tracker || {};
    const tr = A.trackerRate(p);
    const g = A.growth(hist.apps, 5);
    const w = wbBy[p.id] || {};
    const plan = A.store.plan();
    const inTracker = A.store.apps().some((a) => a.programId === p.id);
    const peers = P.filter((q) => isNum(q.accept));
    const selRank = isNum(p.accept) ? peers.filter((q) => q.accept < p.accept).length + 1 : null;

    const kids = [
      h('div', { class: 'detail-head' }, [
        h('div', null, [
          h('div', { class: 'small muted' }, [h('span', { class: 'reg ' + A.regionCls(p.region) }), p.region, p.rank ? ` · ${rankLabel(p)} (${p.rankEdition || ''})` : '']),
          h('h3', null, p.school), h('div', { class: 'muted' }, p.program),
          p.tagline ? h('p', { class: 'small', style: 'margin:0.4rem 0 0' }, p.tagline) : null,
        ]),
        h('div', { class: 'btn-row' }, [
          p.web ? h('a', { class: 'btn btn-sm', href: p.web, target: '_blank', rel: 'noopener' }, 'Program site ↗') : null,
          p.url ? h('a', { class: 'btn btn-sm', href: p.url, target: '_blank', rel: 'noopener' }, 'QuantNet ↗') : null,
          h('button', { class: 'btn btn-sm', type: 'button', onclick: () => toggleCompare(p.id) }, state.compare.includes(p.id) ? 'Remove from compare' : 'Compare'),
          inTracker ? h('a', { class: 'btn btn-sm', href: 'index.html' }, 'In my tracker →')
            : h('button', { class: 'btn btn-sm btn-primary', type: 'button', onclick: () => { A.store.upsert({ id: A.store.newId('app'), kind: 'app', programId: p.id, school: p.school, program: p.program, status: 'Researching' }); drawDetail(); } }, 'Add to my tracker'),
        ]),
      ]),
      h('h4', { class: 'opt-label' }, 'Admissions'),
      kv([
        ['Acceptance rate', pct(p.accept, 1), p.admYear], ['Yield', pct(p.yield, 1), p.admYear], ['Applications', int(p.apps), p.appsYear],
        ['Incoming class', int(p.classSize)], ['Women', pct((latestShare(hist.women, hist.men) || [])[1]), (latestShare(hist.women, hist.men) || [])[0]],
        ['International', pct((latestShare(hist.intl, hist.residents) || [])[1]), (latestShare(hist.intl, hist.residents) || [])[0]],
        ['More selective than', selRank ? `${peers.length - selRank} of ${peers.length - 1}` : null, 'programs with data'],
        ['Application growth', g ? (g.cagr > 0 ? '+' : '') + g.cagr.toFixed(1) + '%/yr' : null, g ? `${g.from[0]}–${g.to[0]}` : ''],
      ]),
      h('h4', { class: 'opt-label' }, 'Outcomes and cost'),
      kv([
        ['Employed at graduation', pct(p.empGrad), p.outYear], ['Employed at 3 months', pct(p.emp3), p.outYear],
        ['Base salary', money(p.base, p.salaryCur)], ['Avg total compensation', money(p.totalComp, p.salaryCur)],
        ['Tuition', money(p.tuition, p.tuitionCur), p.tuitionYear], ['Resident tuition', money(p.resTuition, p.tuitionCur)],
        ['Salary ÷ tuition', isNum(sTU(p)) ? sTU(p).toFixed(2) + '×' : null],
        ['Rating', isNum(p.rating) ? p.rating.toFixed(2) + ' / 5' : null, (p.reviews || 0) + ' reviews'],
        p.rankList ? ['QuantNet score', fix(p.rankList.score, 0), 'peer ' + fix(p.rankList.peer, 1)] : null,
      ]),
      p.deadlines ? h('p', { class: 'small' }, [h('strong', null, 'Deadlines: '), p.deadlines]) : null,
    ];

    // total cost and expected loan
    const c = cost(p);
    kids.push(h('h4', { class: 'opt-label' }, 'Total cost and expected loan'));
    if (c) {
      const lt = c.loanTerms;
      kids.push(kv([
        ['Tuition', money(c.tuitionUSD), c.cur !== 'USD' ? money(c.tuitionLocal, c.cur) : null],
        ['Living costs', money(c.livingUSD), `${money(c.livingMonth, c.cur)}/mo × ${c.months} mo in ${c.city}`],
        ['Total cost of the program', (c.source === 'estimate' ? '≈ ' : '') + money(c.totalUSD), A.inr(c.totalINR)],
        c.scholarshipINR ? ['Expected scholarship', '− ' + A.inr(c.scholarshipINR), 'private estimate'] : null,
        c.ownFunds ? ['Own funds', '− ' + A.inr(c.ownFunds)] : null,
        ['Expected loan', A.inr(c.loanINR), c.loanINR ? money(c.loanINR / S.fx.USD) : null],
        c.loanINR ? ['Interest before repayment starts', A.inr(c.emi.J), `simple interest, ${c.months + lt.grace} mo`] : null,
        c.loanINR ? ['EMI', A.inr(c.emi.L) + '/mo', `${lt.years} yr at ${(lt.rate * 100).toFixed(1)}%`] : null,
        c.loanINR ? ['Total repaid', A.inr(c.emi.M), `${(c.emi.M / c.loanINR).toFixed(2)}× the loan`] : null,
      ]));
      kids.push(h('p', { class: 'ap-note' }, [costNote(c) + ' Exchange rates, living costs, loan terms and own funds can be changed on the ', h('a', { href: 'costs.html' }, 'Costs page'), '.']));
    } else {
      kids.push(h('p', { class: 'ap-note' }, isNum(p.tuition)
        ? `No estimate: the workbook has no living cost for this city${['USD', 'GBP', 'CAD'].includes(p.tuitionCur) ? '' : ' or exchange rate for ' + p.tuitionCur}, so only tuition (${money(p.tuition, p.tuitionCur)}) is known.`
        : 'No estimate: QuantNet lists no tuition for this program.'));
    }

    // self-reported applications: outcomes by cycle, subgroups; then reviews
    const two = h('div'), two2 = h('div', { class: 'ap-grid-2' });
    const K = p.trk;
    if (K && K.cycles && K.cycles.length) {
      const rowsC = K.cycles.slice().reverse();
      const tblC = h('div', { class: 'table-scroll' });
      A.table(tblC, [
        { label: 'Cycle', cls: 'col-money', get: (c) => c[0], sortable: false },
        { label: 'Reported', num: true, get: (c) => c[1], sortable: false },
        { label: 'Admitted', num: true, get: (c) => c[2], sortable: false },
        { label: 'Rejected', num: true, get: (c) => c[3], sortable: false },
        { label: 'Waiting', num: true, title: 'Pending or waitlisted', get: (c) => c[4] || null, sortable: false },
        { label: 'Admit rate', num: true, title: 'Admitted ÷ (admitted + rejected)', get: (c) => (c[2] + c[3] ? (100 * c[2]) / (c[2] + c[3]) : null), fmt: (v, c) => (isNum(v) ? h('span', null, [pct(v), c[2] + c[3] < 10 ? h('span', { class: 'sub' }, 'few') : null]) : ''), sortable: false },
        { label: 'Days', num: true, title: 'Median days from submission to decision', get: (c) => c[5], fmt: (v) => (isNum(v) ? Math.round(v) : ''), sortable: false },
      ], rowsC, { compact: true });
      const R = K.recent || {}, Al = K.all || {}, C = K.current || {};
      const sub = (o, rk, nk, who) => (isNum(o[rk]) && o[nk] >= 5 ? `${who} ${pct(o[rk])} (n=${o[nk]})` : null);
      const groups = [sub(R, 'india_admit_rate', 'india_decided', 'Indian applicants'), sub(R, 'intl_admit_rate', 'intl_decided', 'international'), sub(R, 'domestic_admit_rate', 'domestic_decided', 'domestic')].filter(Boolean);
      two.append(h('div', null, [h('h4', { class: 'opt-label' }, 'What applicants report: outcomes by cycle'), tblC,
        h('p', { class: 'ap-note' }, [
          `${int(Al.reported)} self-reported applications on QuantNet's tracker; ${int(Al.admitted)} admitted, ${int(Al.rejected)} rejected${Al.enrolled ? `, ${int(Al.enrolled)} of the admits enrolled` : ''}. `,
          isNum(R.admit_rate) && R.decided >= 10 ? `Last 3 cycles: ${pct(R.admit_rate)} admitted of ${R.decided} decisions${isNum(R.median_decision_days) ? `, median ${Math.round(R.median_decision_days)} days to a decision` : ''}. ` : '',
          C.reported ? `${QN.meta.tracker.currentCycle} so far: ${C.admitted} admitted, ${C.rejected || 0} rejected, ${(C.pending || 0) + (C.waitlisted || 0)} waiting. ` : '',
          groups.length ? `Admit rate by applicant, last 3 cycles: ${groups.join(', ')}. ` : '',
          isNum(R.admit_median_gre_quant) && R.admit_gre_n >= 5 ? `Admits' median GRE Quant ${R.admit_median_gre_quant} (n=${R.admit_gre_n}). ` : '',
          isNum(p.accept) && isNum(R.admit_rate) && R.decided >= 10 ? `The official rate is ${pct(p.accept, 1)}: people who post results are a stronger-than-average group, so treat these as relative, not as your odds.` : 'Self-reported, so stronger applicants are over-represented.',
        ])]));
    } else {
      const t = p.tracker || {};
      const trN = (t.accepted || 0) + (t.rejected || 0) + (t.waitlisted || 0) + (t.pending || 0);
      if (trN) {
        const trk = h('div');
        A.chart.bars(trk, [['Accepted', t.accepted, 'c-good'], ['Rejected', t.rejected, 'c-bad'], ['Waitlisted', t.waitlisted, 'c-warn'], ['Pending', t.pending, 'c-idle']]
          .map(([label, v, cls]) => ({ label, value: v || 0, cls, text: int(v || 0) })));
        two.append(h('div', null, [h('h4', { class: 'opt-label' }, 'QuantNet tracker (all cycles)'), trk,
          h('p', { class: 'ap-note' }, tr ? `Tracker admit rate ${pct(tr.rate)} from ${tr.n} decisions.` : 'Too few tracker decisions for a rate.')]));
      }
    }
    if (p.rv && p.rv.n) {
      const V = p.rv, rvEl = h('div');
      const bars = [['Overall', V.avg], ['Career services', V.career], ['Courses and instructors', V.courses], ['Student quality', V.students]].filter(([, v]) => isNum(v));
      A.chart.bars(rvEl, bars.map(([label, v]) => ({ label, value: v, cls: 'c-a', text: v.toFixed(2) + ' / 5' })), { max: 5 });
      two2.append(h('div', null, [h('h4', { class: 'opt-label' }, `What students say: ${V.n} review${V.n === 1 ? '' : 's'}`), rvEl,
        h('p', { class: 'ap-note' }, [
          isNum(V.recommendPct) && V.recommendN >= 3 ? `${pct(V.recommendPct)} of the ${V.recommendN} reviewers who answered would recommend the program. ` : '',
          V.recentN ? `${V.recentN} review${V.recentN === 1 ? '' : 's'} in the last three years${isNum(V.recentAvg) ? `, averaging ${V.recentAvg.toFixed(2)}` : ''}${isNum(V.recentAvg) && isNum(V.avg) && Math.abs(V.recentAvg - V.avg) >= 0.3 ? (V.recentAvg > V.avg ? ', better than its long-run average' : ', below its long-run average') : ''}. ` : 'No reviews in the last three years. ',
          'Sub-ratings come from the newer review form, so they cover fewer reviews. ',
          p.url ? h('a', { href: p.url + 'reviews', target: '_blank', rel: 'noopener' }, 'Read the reviews on QuantNet →') : null,
        ])]));
    }
    if (two.children.length) { kids.push(two); }
    if (p.mix && p.mix.items.length) {
      const mx = h('div');
      A.chart.bars(mx, p.mix.items.map((m, i) => ({ label: m.type, value: m.pct, cls: ['c-a', 'c-b', 'c-c', 'c-d'][i % 4], text: `${m.pct}% (${m.n})` })), { max: 100 });
      two2.append(h('div', null, [h('h4', { class: 'opt-label' }, 'Employer mix'), mx, h('p', { class: 'ap-note' }, p.mix.note + '. Shares of listed employers, not of graduates.')]));
    }
    if (two2.children.length) kids.push(two2);

    // workbook facts
    const r = w.ranked;
    if (r) {
      const pl = plan && plan.ranked && plan.ranked[r.key];
      const persona = pl ? C.ranked(r, A.costCtx(S), pl) : null;
      kids.push(h('h4', { class: 'opt-label' }, 'From my research workbook'));
      kids.push(kv([
        ['Test', r.test], ['Letters', r.lors], ['Duration', r.duration], ['City', r.city],
        ['Application fee', isNum(r.fee) ? money(r.fee, r.cur) : r.feeText],
      ]));
      if (r.funding) kids.push(h('p', { class: 'small' }, [h('strong', null, 'Funding: '), r.funding]));
      if (r.deadline) kids.push(h('p', { class: 'small' }, [h('strong', null, 'Next deadline: '), r.deadline]));
      if (r.testDetail) kids.push(h('p', { class: 'small' }, [h('strong', null, 'Test policy: '), r.testDetail]));
      if (persona && isNum(persona.chance)) {
        kids.push(h('div', { class: 'callout' }, [
          h('p', null, [h('span', { class: 'private-flag' }, '● Private, from your imported plan'), ' ']),
          h('p', null, [h('strong', null, `Estimated chance ${Math.round(pl.chance[0] * 100)}–${Math.round(pl.chance[1] * 100)}% (${persona.tier}). `),
            `Expected scholarship ${A.inr(persona.AH)}; loan needed ${A.inr(persona.AJ)}.`]),
          pl.insight ? h('p', null, pl.insight) : null,
          pl.notes ? h('p', { class: 'small muted' }, pl.notes) : null,
        ]));
      }
      kids.push(h('p', { class: 'ap-note' }, [h('a', { href: 'costs.html' }, 'See the full cost, loan and payback model →')]));
    }

    // history charts
    const mc = h('div', { class: 'mini-charts' });
    const chart = (title, series, o) => { const box = h('div'); const has = series.some((s) => s.points && s.points.length); if (!has) return; mc.append(h('div', null, [h('h4', null, title), box])); A.chart.lines(box, series, Object.assign({ height: 230, width: 520 }, o)); };
    chart('Applications', [{ name: 'Applications', cls: 'c-a', points: hist.apps }], { yMin: 0, yFmt: (v) => int(v) });
    chart('Acceptance and yield (%)', [{ name: 'Acceptance', cls: 'c-a', points: hist.accept }, { name: 'Yield', cls: 'c-b', points: hist.yield }], { yMin: 0, yFmt: (v) => Math.round(v) + '%', tipFmt: (v) => v.toFixed(1) + '%' });
    chart('Employment (%)', [{ name: 'At graduation', cls: 'c-a', points: hist.empGrad }, { name: 'At 3 months', cls: 'c-c', points: hist.emp3 }, { name: 'In the US', cls: 'c-d', points: hist.empUS }], { yFmt: (v) => Math.round(v) + '%' });
    chart(`Compensation (${p.salaryCur || 'USD'})`, [{ name: 'Base salary', cls: 'c-a', points: hist.base }, { name: 'Additional', cls: 'c-b', points: hist.addl }, { name: 'Total', cls: 'c-c', points: hist.total }], { yMin: 0, yFmt: (v) => money(v, p.salaryCur, true) });
    const sharePts = (a, b) => (a || []).map(([y, v]) => { const o = (b || []).find((x) => x[0] === y); return o && v + o[1] > 0 ? [y, (100 * v) / (v + o[1])] : null; }).filter(Boolean);
    chart('Class composition (%)', [{ name: 'Women', cls: 'c-b', points: sharePts(hist.women, hist.men) }, { name: 'International', cls: 'c-a', points: sharePts(hist.intl, hist.residents) }], { yMin: 0, yFmt: (v) => Math.round(v) + '%', tipFmt: (v) => v.toFixed(0) + '%' });
    chart(`Tuition (${p.tuitionCur || ''})`, [{ name: 'Tuition', cls: 'c-a', points: hist.tuition }, { name: 'Resident', cls: 'c-c', points: hist.resTuition }], { yMin: 0, yFmt: (v) => money(v, p.tuitionCur, true) });
    chart('QuantNet rank (lower is better)', [{ name: 'Rank', cls: 'c-d', points: (hist.rank || []).map(([y, v]) => [y, -v]) }], { yFmt: (v) => '#' + Math.abs(Math.round(v)) });
    if (mc.children.length) kids.push(h('h4', { class: 'opt-label' }, 'History'), mc);
    else kids.push(h('p', { class: 'ap-note' }, 'QuantNet has no year-by-year history for this program.'));

    el.replaceChildren(...kids.filter(Boolean));
    el.hidden = false;
    if (scroll) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------- compare ---------- */
  function toggleCompare(id) {
    const i = state.compare.indexOf(id);
    if (i >= 0) state.compare.splice(i, 1);
    else { if (state.compare.length >= 4) state.compare.shift(); state.compare.push(id); }
    drawTable(); drawCompare(); if (state.sel) drawDetail();
  }
  function drawCompare() {
    const el = document.getElementById('compare');
    const ps = state.compare.map((id) => A.byId.get(id)).filter(Boolean);
    if (!ps.length) { el.hidden = true; return; }
    const rows = [
      ['Region', (p) => p.region], ['QuantNet rank', rankLabel], ['Acceptance', (p) => pct(p.accept, 1)], ['Yield', (p) => pct(p.yield, 1)],
      ['Applications', (p) => int(p.apps)], ['Class size', (p) => int(p.classSize)], ['Employed at graduation', (p) => pct(p.empGrad)],
      ['Employed at 3 months', (p) => pct(p.emp3)], ['Base salary', (p) => money(p.base, p.salaryCur)], ['Total compensation', (p) => money(p.totalComp, p.salaryCur)],
      ['Tuition', (p) => money(p.tuition, p.tuitionCur)],
      ['Total cost', (p) => { const c = cost(p); return c ? `${c.source === 'estimate' ? '≈ ' : ''}${money(c.totalUSD)} (${A.inr(c.totalINR)})` : '—'; }],
      ['Expected loan', (p) => { const c = cost(p); return c ? A.inr(c.loanINR) : '—'; }],
      ['EMI', (p) => { const c = cost(p); return c && c.loanINR ? `${A.inr(c.emi.L)}/mo over ${c.loanTerms.years} yr` : '—'; }],
      ['Salary ÷ tuition', (p) => (isNum(sTU(p)) ? sTU(p).toFixed(2) + '×' : '—')],
      ['Application growth (5 yr)', (p) => (isNum(appsGrowth(p)) ? appsGrowth(p).toFixed(1) + '%/yr' : '—')],
      ['Tracker admit rate', (p) => { const t = A.trackerRate(p); return t ? `${pct(t.rate)} (n=${t.n})` : '—'; }],
      ['Rating', (p) => (isNum(p.rating) ? p.rating.toFixed(2) : '—')], ['Deadlines', (p) => p.deadlines || '—'],
    ];
    el.replaceChildren(
      h('div', { class: 'detail-head' }, [h('h3', null, `Comparing ${ps.length} program${ps.length > 1 ? 's' : ''}`), h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { state.compare = []; drawTable(); drawCompare(); } }, 'Clear')]),
      h('div', { class: 'table-wrap' }, h('table', { class: 'log-table ap-table' }, [
        h('thead', null, h('tr', null, [h('th', null, ''), ...ps.map((p) => h('th', null, [h('a', { href: '#p=' + p.id, onclick: (e) => { e.preventDefault(); select(p.id, true); } }, p.school), h('div', { class: 'sub', style: 'text-transform:none;font-weight:400' }, p.program)]))])),
        h('tbody', null, rows.map(([label, f]) => h('tr', null, [h('td', null, h('strong', null, label)), ...ps.map((p) => h('td', null, f(p)))]))),
      ])),
    );
    el.hidden = false;
  }

  drawChips();
  drawTable();
  const m = location.hash.match(/p=(\d+)/);
  if (m && A.byId.get(+m[1])) select(+m[1], true);
  A.store.onChange(() => { S = A.assumptions(); PLAN = A.store.plan(); costMemo.clear(); drawTable(); drawCompare(); if (state.sel) drawDetail(); });
})();
