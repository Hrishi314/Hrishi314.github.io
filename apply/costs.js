/* Costs, loan & ROI: the workbook's sheets recomputed live from editable assumptions (apply/calc.js holds the formulas). */
(function () {
  'use strict';
  const A = window.AP, { h, WB, QN, money, inr, pct, fix, int, isNum, median } = A;
  const C = window.ApplyCalc;
  A.subnav('costs.html');
  document.querySelectorAll('.qn-date').forEach((e) => (e.textContent = (QN.meta.scraped || '').slice(0, 10)));

  /* ---------- assumptions (defaults = workbook; overrides saved in the private store) ---------- */
  const strip = (o) => { const c = Object.assign({}, o); delete c.notes; return c; };
  const DEF = {
    fx: Object.assign({}, WB.fx),
    loan: { rate: WB.loan.rate, years: WB.loan.years, grace: WB.loan.grace },
    ownFunds: 0,
    roi: strip(WB.roiParams),
    mp: strip(WB.masterParams),
    living: Object.fromEntries(WB.living.map((l) => [l.city, l.month])),
    cadCanada: 61.4,
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  let S;
  function loadS() {
    const o = A.store.settings();
    S = clone(DEF);
    for (const g of ['fx', 'loan', 'roi', 'mp', 'living']) if (o[g]) Object.assign(S[g], o[g]);
    if (isNum(o.ownFunds)) S.ownFunds = o.ownFunds;
    else { const pl = A.store.plan(); if (pl && pl.loan && isNum(pl.loan.ownFunds)) S.ownFunds = pl.loan.ownFunds; }
    if (isNum(o.cadCanada)) S.cadCanada = o.cadCanada;
  }
  function saveS() {
    const diff = {};
    for (const g of ['fx', 'loan', 'roi', 'mp', 'living']) { const d = {}; for (const k in S[g]) if (JSON.stringify(S[g][k]) !== JSON.stringify(DEF[g][k])) d[k] = S[g][k]; if (Object.keys(d).length) diff[g] = d; }
    if (S.ownFunds !== DEF.ownFunds) diff.ownFunds = S.ownFunds;
    if (S.cadCanada !== DEF.cadCanada) diff.cadCanada = S.cadCanada;
    const cur = A.store.get('assumptions');
    if (!Object.keys(diff).length) { if (cur && cur.data) A.store.remove('assumptions'); }
    else A.store.upsert({ id: 'assumptions', kind: 'settings', data: diff });
    updateHeader();
  }
  const hdr = { text: null, btn: null };
  function updateHeader() {
    const n = changedCount();
    if (hdr.text) hdr.text.textContent = `Defaults are the workbook's values. ${n ? `${n} changed (outlined); saved privately in this browser.` : 'Edit any field to see every table below update.'}`;
    if (hdr.btn) hdr.btn.disabled = !n;
  }
  const changedCount = () => { const o = A.store.settings(); return Object.values(o).reduce((n, v) => n + (typeof v === 'object' ? Object.keys(v).length : 1), 0); };
  const ctx = () => ({ fx: S.fx, living: WB.living.map((l) => Object.assign({}, l, { month: S.living[l.city] })), tiers: WB.tiers, ownFunds: S.ownFunds });
  const plan = () => A.store.plan();
  const key = (r) => r.key || `${r.school}|${r.program}`;
  const progLink = (r) => (r.qn != null ? h('a', { href: A.programURL(r.qn), title: 'Open in the program explorer' }, r.school) : r.school);
  const progCell = (r) => h('span', null, [h('strong', null, progLink(r)), h('span', { class: 'sub' }, r.program)]);
  const privTag = () => h('span', { class: 'private-flag', title: 'From your imported private plan; not part of the public site' }, '● private');

  /* ---------- plan callout ---------- */
  function drawCallout() {
    const el = document.getElementById('plan-callout');
    const pl = plan();
    el.replaceChildren(pl
      ? h('p', null, [h('span', { class: 'private-flag' }, '● Private plan loaded'), ` (built ${pl.built || '?'}): admit chances, expected scholarships, profile fit and the full weighted score are shown in this browser only. `, h('a', { href: 'index.html#data' }, 'Manage data')])
      : h('p', null, ['Public view: every cost, loan, tax and payback figure below is shown. Personal inputs from the workbook (admit chances, scholarships, profile fit) stay out of the public site, so the weighted score here uses only its public parts. ',
        h('a', { href: 'index.html#data' }, 'Import your private plan'), ' to see the full version.']));
  }

  /* ---------- assumptions panel ---------- */
  const GROUPS = [
    ['Exchange rates (₹ per unit)', 'fx', [['USD', 'US dollar', 0.01], ['GBP', 'British pound', 0.01], ['CAD', 'Canadian dollar', 0.01]], null],
    ['Education loan', 'loan', [['rate', 'Interest rate', 0.001, 'pct'], ['years', 'Repayment years', 1], ['grace', 'Grace months after course', 1]], [['ownFunds', 'Own funds (₹)', 10000]]],
    ['After-tax payback (ROI sheet)', 'roi', [['rate', 'Loan rate', 0.001, 'pct'], ['raise', 'Annual raise', 0.005, 'pct'], ['buffer', 'Living buffer', 0.01, 'pct'], ['inflation', 'Cost inflation', 0.005, 'pct'], ['grace', 'Grace months', 1], ['bonusTax', 'Tax on sign-on bonus', 0.01, 'pct'], ['stdDeduction', 'US standard deduction ($)', 100], ['payroll', 'US payroll tax from year 4', 0.0005, 'pct']], null],
    ['Weighted score (Master_Top10 / Scoring)', 'mp', [['wEmp', 'Weight: employment', 0.01, 'pct'], ['wSalary', 'Weight: salary', 0.01, 'pct'], ['wPayback', 'Weight: payback', 0.01, 'pct'], ['wUSA', 'Weight: US location', 0.01, 'pct'], ['wChance', 'Weight: admit chance (private)', 0.01, 'pct'], ['wFit', 'Weight: profile fit (private)', 0.01, 'pct'],
      ['salaryBench', 'Salary for a full score ($)', 1000], ['paybackZero', 'Payback years scoring 0', 0.5], ['share', 'Share of surplus to the loan', 0.01, 'pct'], ['takeUS', 'Take-home share, US', 0.01, 'pct'], ['takeCA', 'Take-home share, Canada', 0.01, 'pct'], ['usaScore', 'Location score: US', 1], ['caScore', 'Location score: Canada', 1], ['inr', '₹ per USD in these sheets', 0.01], ['rate', 'Loan rate', 0.001, 'pct'], ['grace', 'Grace months', 1]], [['cadCanada', '₹ per CAD (Canada sheet)', 0.1]]],
  ];
  function drawAssumptions() {
    const el = document.getElementById('assumptions');
    const inputFor = (group, k, label, step, kind) => {
      const get = () => (group ? S[group][k] : S[k]), def = group ? DEF[group][k] : DEF[k];
      const show = (v) => (kind === 'pct' ? +(v * 100).toFixed(4) : v);
      const inp = h('input', { type: 'number', step: kind === 'pct' ? step * 100 : step, value: show(get()), class: get() !== def ? 'changed' : null, title: `Workbook value: ${show(def)}${kind === 'pct' ? '%' : ''}` });
      inp.addEventListener('input', () => {
        const v = parseFloat(inp.value); if (!isFinite(v)) return;
        const val = kind === 'pct' ? v / 100 : v;
        if (group) S[group][k] = val; else S[k] = val;
        inp.classList.toggle('changed', val !== def);
        recompute();
      });
      inp.addEventListener('change', saveS);
      return h('label', null, [label + (kind === 'pct' ? ' (%)' : ''), inp]);
    };
    el.replaceChildren(
      h('div', { class: 'detail-head' }, [h('div', null, [h('h3', null, 'Assumptions'), (hdr.text = h('p', { class: 'small muted', style: 'margin:0' }))]),
        h('div', { class: 'btn-row' }, [(hdr.btn = h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { A.store.remove('assumptions'); loadS(); drawAssumptions(); recompute(); } }, 'Reset to workbook'))])]),
      ...GROUPS.map(([title, g, fields, extra]) => h('details', { class: 'ap-more', open: g === 'fx' || g === 'loan' ? true : null }, [
        h('summary', null, title),
        h('div', { class: 'assume-grid' }, [...fields.map(([k, label, step, kind]) => inputFor(g, k, label, step, kind)), ...(extra || []).map(([k, label, step]) => inputFor(null, k, label, step))]),
        g === 'fx' ? h('p', { class: 'ap-note' }, WB.fxNote) : g === 'loan' ? h('ul', { class: 'ap-note' }, Object.values(WB.loan.notes).map((t) => h('li', null, t))) : null,
      ])),
      h('details', { class: 'ap-more' }, [h('summary', null, 'Living costs per month (all-in)'), h('p', { class: 'ap-note' }, WB.livingNote),
        h('div', { class: 'assume-grid' }, WB.living.map((l) => {
          const inp = h('input', { type: 'number', step: 50, value: S.living[l.city], class: S.living[l.city] !== DEF.living[l.city] ? 'changed' : null, title: l.basis });
          inp.addEventListener('input', () => { const v = parseFloat(inp.value); if (!isFinite(v)) return; S.living[l.city] = v; inp.classList.toggle('changed', v !== DEF.living[l.city]); recompute(); });
          inp.addEventListener('change', saveS);
          return h('label', { title: l.basis }, [`${l.city} (${l.cur})`, inp]);
        }))]),
    );
    updateHeader();
  }

  /* ---------- sections ---------- */
  const secs = document.getElementById('sections');
  const sec = (id, title, lead) => { const body = h('div'); secs.append(h('div', { class: 'ap-card', id }, [h('h3', null, title), lead ? h('p', { class: 'small muted' }, lead) : null, body])); return body; };
  const elRanked = sec('cost', 'Cost of attendance and the loan it needs', 'Ranked_Programs and Funding_Loan sheets. Tuition plus living for the whole program, converted at the rates above; the loan is that cost less any scholarship and own funds, with simple interest through the course and grace period, then a fixed EMI.');
  const elEmi = sec('emi', 'EMI calculator', 'Any loan amount, the same rules as the Funding_Loan sheet.');
  const elRoi = sec('roi', 'Years to repay from after-tax salary', 'ROI_Ranking sheet. Starting at the program\'s average salary, all money left after tax and living goes to the loan. ROI = 1 ÷ years. Click rows to add them to the chart.');
  const elScore = sec('score', 'Weighted program score', 'Master_Top10 and Scoring_All_Programs sheets: employment, salary, loan payback and US location, plus (privately) admit chance and profile fit.');
  const elTax = sec('tax', 'US take-home pay calculator', '2026 federal, payroll, state and city income tax on a salary, compared with the MIT living-wage budget for the county you would work in.');
  const elCanada = sec('canada', 'Canada: funded and course-based options', 'Canada_Funded_Shortlist and Canada_Top_by_Admission sheets.');
  const elMethod = sec('method', 'Method, caveats and sources', null);

  /* ranked + loan */
  const regionState = { r: new Set() };
  let rankedTable = null;
  function drawRanked() {
    const a = ctx(), pl = plan(), lp = Object.assign({}, S.loan);
    const rows = WB.ranked.map((r) => {
      const pers = pl && pl.ranked && pl.ranked[r.key];
      const c = C.ranked(r, a, pers || null);
      const ln = C.loan(c.AJ, r.months, lp);
      return { r, c, ln, pers };
    });
    const regions = [...new Set(WB.ranked.map((r) => r.region))];
    const chips = h('div', { class: 'opt-group' }, regions.map((g) => h('button', { type: 'button', class: 'chip' + (regionState.r.has(g) ? ' is-active' : ''), onclick: () => { regionState.r.has(g) ? regionState.r.delete(g) : regionState.r.add(g); rankedTable = null; drawRanked(); } }, [h('span', { class: 'reg ' + A.regionCls(g === 'London' || g === 'UK' ? 'UK & Europe' : g === 'USA' ? 'United States' : g) }), g])));
    const shown = rows.filter((x) => !regionState.r.size || regionState.r.has(x.r.region));
    const cols = [
      { label: 'Program', get: (x) => x.r.school, fmt: (v, x) => progCell(x.r), cls: 'col-prog' },
      { label: 'City', get: (x) => x.r.city, fmt: (v, x) => h('span', null, [v, h('span', { class: 'sub' }, `${x.r.months} months`)]) },
      { label: 'Tuition', num: true, get: (x) => x.c.R, fmt: (v, x) => h('span', null, [money(x.r.tuition, x.r.cur, true), x.r.cur !== 'USD' ? h('span', { class: 'sub' }, money(v, 'USD', true)) : null]) },
      { label: 'Living (USD)', num: true, get: (x) => x.c.U, fmt: (v) => money(v, 'USD', true) },
      { label: 'Total (USD)', num: true, get: (x) => x.c.V, fmt: (v) => money(v, 'USD', true) },
      { label: 'Total (₹)', num: true, get: (x) => x.c.AD, fmt: inr },
    ];
    if (pl) cols.push(
      { label: 'Chance', num: true, get: (x) => x.c.chance, fmt: (v, x) => (isNum(v) ? h('span', null, [pct(v * 100), h('span', { class: 'sub' }, x.c.tier)]) : '') },
      { label: 'Scholarship (₹)', num: true, get: (x) => x.c.AH, fmt: (v) => (v ? inr(v) : '') });
    cols.push(
      { label: 'Loan (₹)', num: true, get: (x) => x.c.AJ, fmt: inr },
      { label: 'Interest to start', num: true, title: 'Simple interest through the course and grace period', get: (x) => x.ln && x.ln.J, fmt: inr },
      { label: 'EMI / month', num: true, get: (x) => x.ln && x.ln.L, fmt: inr },
      { label: 'Total repaid', num: true, get: (x) => x.ln && x.ln.M, fmt: inr });
    const tbl = h('div', { class: 'table-scroll' });
    const totals = shown.map((x) => x.c.AD).filter(isNum), emis = shown.map((x) => x.ln && x.ln.L).filter(isNum);
    const cheap = shown.filter((x) => isNum(x.c.AD)).sort((p, q) => p.c.AD - q.c.AD);
    const byReg = {}; rows.forEach((x) => isNum(x.c.AD) && (byReg[x.r.region] = byReg[x.r.region] || []).push(x.c.AD));
    elRanked.replaceChildren(
      h('div', { class: 'toolbar-row' }, [chips, h('span', { class: 'small muted' }, `${shown.length} programs`), pl ? privTag() : null]),
      h('div', { class: 'kv' }, [
        [inr(median(totals)), 'Median total cost'], [inr(median(emis)), `Median EMI (${S.loan.years} yr at ${(S.loan.rate * 100).toFixed(1)}%)`],
        [cheap[0] ? inr(cheap[0].c.AD) : '—', `Cheapest: ${cheap[0] ? cheap[0].r.school : ''}`], [cheap.length ? inr(cheap[cheap.length - 1].c.AD) : '—', `Most expensive: ${cheap.length ? cheap[cheap.length - 1].r.school : ''}`],
      ].map(([v, l]) => h('div', null, [h('b', null, v), h('span', null, l)]))),
      tbl,
      h('ul', { class: 'obs' }, [
        h('li', null, [h('strong', null, 'By region: '), Object.entries(byReg).map(([g, v]) => `${g} median ${inr(median(v))}`).join(' · '), '.']),
        emis.length ? h('li', null, [h('strong', null, 'Interest adds up: '), `on the median loan, ${S.loan.years} years of EMIs repay ${fix(median(shown.map((x) => x.ln && x.ln.M / Math.max(1, x.c.AJ)).filter(isNum)), 2)}× the amount borrowed. Paying interest during the course, or a shorter tenure, cuts this.`]) : null,
        h('li', null, [h('strong', null, 'Currency risk: '), `a 5% fall in the rupee adds about ${inr(median(totals) * 0.05)} to the median cost. Budget a buffer.`]),
      ].filter(Boolean)),
    );
    rankedTable = A.table(tbl, cols, shown, { sort: [5, 1], compact: true });
  }

  /* EMI calculator */
  const emiS = { amount: 5000000, rate: S ? S.loan.rate : 0.105, years: 10, months: 16, grace: 6, payDuring: false };
  function drawEmi() {
    const out = h('div'), chart = h('div');
    const field = (k, label, step, kind) => {
      const show = (v) => (kind === 'pct' ? +(v * 100).toFixed(3) : kind === 'lakh' ? v / 1e5 : v);
      const inp = h('input', { type: 'number', step, value: show(emiS[k]) });
      inp.addEventListener('input', () => { const v = parseFloat(inp.value); if (!isFinite(v)) return; emiS[k] = kind === 'pct' ? v / 100 : kind === 'lakh' ? v * 1e5 : v; calc(); });
      return h('label', null, [label, inp]);
    };
    const chk = h('input', { type: 'checkbox', checked: emiS.payDuring });
    chk.addEventListener('change', () => { emiS.payDuring = chk.checked; calc(); });
    function calc() {
      const during = emiS.payDuring ? 0 : emiS.amount * emiS.rate * (emiS.months + emiS.grace) / 12;
      const K = emiS.amount + during, i = emiS.rate / 12, n = emiS.years * 12;
      const L = K === 0 ? 0 : i === 0 ? K / n : (K * i) / (1 - Math.pow(1 + i, -n));
      const paidDuring = emiS.payDuring ? emiS.amount * emiS.rate * (emiS.months + emiS.grace) / 12 : 0;
      out.replaceChildren(h('div', { class: 'kv' }, [
        [inr(L), 'EMI per month'], [inr(L * n + paidDuring), 'Total paid'], [inr(L * n + paidDuring - emiS.amount), 'Total interest'],
        [inr(during), emiS.payDuring ? 'Interest added at start (paid as you go)' : 'Interest added before EMIs start'],
        emiS.payDuring ? [inr((emiS.amount * emiS.rate) / 12), 'Interest-only payment during course'] : [`${emiS.months + emiS.grace} months`, 'Until the first EMI'],
      ].map(([v, l]) => h('div', null, [h('b', null, v), h('span', null, l)]))));
      const pts = []; let bal = K;
      for (let m = 0; m <= n; m++) { if (m % 3 === 0 || m === n) pts.push([m / 12, Math.max(0, bal)]); bal = bal * (1 + i) - L; }
      A.chart.lines(chart, [{ name: 'Balance', cls: 'c-a', points: pts }], { yMin: 0, yFmt: (v) => inr(v), xFmt: (v) => `Yr ${Math.round(v)}`, tipFmt: inr, height: 220 });
    }
    elEmi.replaceChildren(
      h('div', { class: 'assume-grid' }, [field('amount', 'Loan (₹ lakh)', 1, 'lakh'), field('rate', 'Interest rate (%)', 0.1, 'pct'), field('years', 'Repayment years', 1), field('months', 'Course months', 1), field('grace', 'Grace months', 1),
        h('label', { style: 'flex-direction:row;align-items:center;gap:0.4rem;margin-top:1.2rem' }, [chk, 'Pay interest during the course'])]),
      out, h('h4', { class: 'opt-label' }, 'Balance after EMIs start'), chart,
    );
    calc();
  }

  /* ROI ranking */
  const roiSel = [];
  function drawRoi() {
    const a = ctx(), pl = plan();
    const rows = WB.roi.map((r) => ({ r, c: C.roi(r, a, S.roi, pl && pl.roiAdjust ? pl.roiAdjust[key(r)] || 0 : 0) }));
    const yrs = (x) => (isNum(x.c.R) ? x.c.R : 99);
    rows.sort((p, q) => yrs(p) - yrs(q));
    rows.forEach((x, i) => (x.rank = i + 1));
    if (!roiSel.length) rows.slice(0, 3).concat(rows.slice(-1)).forEach((x) => roiSel.push(key(x.r)));
    const tbl = h('div', { class: 'table-scroll' }), chart = h('div');
    const cls = ['c-a', 'c-b', 'c-c', 'c-d'];
    function drawChart() {
      const ser = roiSel.map((k, i) => { const x = rows.find((y) => key(y.r) === k); return x ? { name: A.short({ id: x.r.qn, school: x.r.school.replace(/ \(.*\)/, ''), program: x.r.program }, true), cls: cls[i], points: x.c.loanLeft.map((v, y) => [y, v]) } : null; }).filter(Boolean);
      A.chart.lines(chart, ser, { yMin: 0, yFmt: (v) => money(v, 'USD', true), xFmt: (v) => (v === 0 ? 'Start' : `Yr ${v}`), tipFmt: (v) => money(v), height: 260 });
    }
    const cols = [
      { label: '#', num: true, get: (x) => x.rank },
      { label: 'Program', cls: 'col-prog', get: (x) => x.r.school, fmt: (v, x) => h('span', null, [roiSel.includes(key(x.r)) ? h('span', { class: 'reg ' + cls[roiSel.indexOf(key(x.r))] }) : null, progCell(x.r)]) },
      { label: 'Work city', get: (x) => x.r.workCity },
      { label: 'Base salary', num: true, get: (x) => x.r.base, fmt: (v) => money(v, 'USD', true) },
      { label: 'Tax rate', num: true, title: 'State tax + federal on (salary − standard deduction), as a share of salary', get: (x) => x.c.O, fmt: (v) => pct(v * 100, 1) },
      { label: 'Cost', num: true, title: 'Tuition + study-period living', get: (x) => x.c.M, fmt: (v) => money(v, 'USD', true) },
      { label: 'Owed at start', num: true, title: 'After interest, internship income and the after-tax sign-on bonus', get: (x) => x.c.N, fmt: (v) => money(v, 'USD', true) },
      { label: 'Living / yr', num: true, get: (x) => x.c.P, fmt: (v) => money(v, 'USD', true) },
      { label: 'Yr-1 surplus', num: true, get: (x) => x.c.Q, fmt: (v) => money(v, 'USD', true) },
      { label: 'Years to repay', num: true, get: (x) => (isNum(x.c.R) ? x.c.R : 99), fmt: (v, x) => (isNum(x.c.R) ? x.c.R.toFixed(2) : h('span', { class: 'pill-s c-bad' }, 'over 12')) },
      { label: 'Emp. 3 mo', num: true, get: (x) => x.r.emp3, fmt: (v) => (isNum(v) ? pct(v * 100) : '') },
    ];
    const t = A.table(tbl, cols, rows, { sort: [0, 1], compact: true, rowAttrs: (x) => ({ class: 'is-click' + (roiSel.includes(key(x.r)) ? ' is-sel' : ''), title: x.r.basis || '', onclick: () => {
      const k = key(x.r), i = roiSel.indexOf(k);
      if (i >= 0) roiSel.splice(i, 1); else { if (roiSel.length >= 4) roiSel.shift(); roiSel.push(k); }
      t.redraw(); drawChart();
    } }) });
    const fast = rows.filter((x) => isNum(x.c.R));
    const never = rows.filter((x) => !isNum(x.c.R));
    const lowEmp = fast.slice(0, 8).filter((x) => isNum(x.r.emp3) && x.r.emp3 < 0.85);
    elRoi.replaceChildren(
      h('h4', { class: 'opt-label' }, 'Loan balance by year (USD)'), chart, tbl,
      h('ul', { class: 'obs' }, [
        fast.length ? h('li', null, [h('strong', null, 'Fastest payback: '), fast.slice(0, 3).map((x) => `${x.r.school} (${x.c.R.toFixed(1)} yr)`).join(', '), '.']) : null,
        h('li', null, [h('strong', null, `${fast.filter((x) => x.c.R <= 3).length} of ${rows.length}`), ' programs repay within 3 years at average pay; median ', h('strong', null, `${fix(median(fast.map((x) => x.c.R)), 1)} years`), never.length ? `; ${never.length} take more than 12.` : '.']),
        lowEmp.length ? h('li', null, [h('strong', null, 'Check placement too: '), lowEmp.map((x) => `${x.r.school} (${pct(x.r.emp3 * 100)} employed at 3 months)`).join(', '), ' rank well here only if you land a job at the average salary.']) : null,
        pl && pl.roiAdjust && Object.keys(pl.roiAdjust).length ? h('li', null, [privTag(), ' Your private cost adjustments from the workbook are applied.']) : null,
      ].filter(Boolean)),
      h('ul', { class: 'ap-note' }, WB.roiParams.notes.map((n) => h('li', null, n))),
    );
    drawChart();
  }

  /* weighted score */
  function drawScore() {
    const pl = plan(), mp = S.mp;
    const sRows = WB.scoring.map((r) => {
      const pers = pl && pl.scoring && pl.scoring[r.key];
      const c = C.scoreFrom({ net: r.net, months: r.months, living: r.living, salary: r.salary, country: r.country, empGrad: r.empGrad, emp3: r.emp3, emp6: r.emp6 }, mp, pers || null);
      return { r, c, pers };
    });
    const mRows = WB.master.map((r) => { const pers = pl && pl.master && pl.master[r.key]; return { r, c: C.master(r, mp, pers || null), pers }; });
    const full = !!pl;
    const scoreOf = (x) => (full && isNum(x.c.AO) ? x.c.AO : x.c.publicScore);
    const tblS = h('div', { class: 'table-scroll' }), tblM = h('div', { class: 'table-scroll' });
    const sCols = [
      { label: 'Program', cls: 'col-prog', get: (x) => x.r.school, fmt: (v, x) => progCell(x.r) },
      { label: 'Employment', num: true, title: `${mp.eGrad * 100}% at graduation + ${mp.e3 * 100}% at 3 months + ${mp.e6 * 100}% at 6 months`, get: (x) => x.c.AF, fmt: (v) => fix(v, 1) },
      { label: 'Salary', num: true, title: `Base salary ÷ ${money(mp.salaryBench)} × 100, capped`, get: (x) => x.c.AH, fmt: (v) => fix(v, 0) },
      { label: 'Net cost', num: true, title: 'Cost of attendance − funding − internship (USD)', get: (x) => x.r.net, fmt: (v) => money(v, 'USD', true) },
      { label: 'Payback yrs', num: true, get: (x) => x.c.AN, fmt: (v) => (v >= 99 ? 'never' : fix(v, 1)) },
      { label: 'Payback', num: true, get: (x) => x.c.pay, fmt: (v) => fix(v, 0) },
      { label: 'Location', num: true, get: (x) => x.c.usa, fmt: (v) => fix(v, 0) },
    ];
    if (full) sCols.push({ label: 'Chance', num: true, get: (x) => x.pers && x.pers.chance, fmt: (v) => (isNum(v) ? v + '%' : '') }, { label: 'Fit', num: true, get: (x) => x.pers && x.pers.fit, fmt: (v) => (isNum(v) ? v + '/10' : '') });
    sCols.push({ label: full ? 'Score /100' : 'Public score /100', num: true, get: scoreOf, fmt: (v) => h('strong', null, fix(v, 1)) });
    if (full) sCols.push({ label: 'Selected', get: (x) => x.pers && x.pers.selected, fmt: (v, x) => (x.pers && x.pers.comment ? h('span', { title: x.pers.comment }, v || '') : v || '') });
    const mCols = [
      { label: 'Program', cls: 'col-prog', get: (x) => x.r.school, fmt: (v, x) => progCell(x.r) },
      { label: 'Apply cost', num: true, title: 'Application fee + score reports (USD)', get: (x) => x.c.M, fmt: (v) => money(v) },
      { label: 'Tuition', num: true, get: (x) => x.r.tuition, fmt: (v) => money(v, 'USD', true) },
      { label: 'Living', num: true, get: (x) => x.c.T, fmt: (v, x) => h('span', null, [money(v, 'USD', true), h('span', { class: 'sub' }, `${money(x.r.living)}/mo × ${x.r.months}`)]) },
      { label: 'Setup', num: true, get: (x) => x.r.setup, fmt: (v) => money(v, 'USD', true) },
      { label: 'Funding', num: true, get: (x) => x.c.Y, fmt: (v) => (v ? money(v, 'USD', true) : '—') },
      { label: 'Internship', num: true, get: (x) => x.r.intern, fmt: (v) => (v ? money(v, 'USD', true) : '—') },
      { label: 'Net out of pocket', num: true, get: (x) => x.c.AA, fmt: (v, x) => h('span', null, [money(v, 'USD', true), h('span', { class: 'sub' }, `₹${fix(x.c.AB, 1)} L`)]) },
      { label: 'Owed at start', num: true, get: (x) => x.c.AL, fmt: inr },
      { label: 'Monthly budget', num: true, title: '(salary × take-home − living × 12) × share ÷ 12, in ₹', get: (x) => x.c.AM, fmt: inr },
      { label: 'Payback yrs', num: true, get: (x) => x.c.AN, fmt: (v) => (v >= 99 ? 'never' : fix(v, 1)) },
      { label: 'Emp. & exposure /10', num: true, get: (x) => x.c.AI, fmt: (v) => fix(v, 1) },
      { label: full ? 'Score' : 'Public score', num: true, get: scoreOf, fmt: (v) => h('strong', null, fix(v, 1)) },
    ];
    if (full) mCols.push({ label: 'Tier', get: (x) => x.c.tier, fmt: (v) => (v ? h('span', { class: 'pill-s ' + ({ Safe: 'c-good', Target: 'c-info', Reach: 'c-warn', Ambitious: 'c-bad' }[v] || 'c-idle') }, v) : '') });
    const top = sRows.slice().sort((a, b) => scoreOf(b) - scoreOf(a));
    const wsum = mp.wEmp + mp.wSalary + mp.wPayback + mp.wUSA + mp.wChance + mp.wFit;
    const bars = h('div');
    A.chart.bars(bars, top.slice(0, 12).map((x) => ({ label: A.short({ id: x.r.qn, school: x.r.school.replace(/ \(.*\)/, ''), program: x.r.program }, true), title: `${x.r.school} — ${x.r.program}`, href: x.r.qn != null ? A.programURL(x.r.qn) : null, value: scoreOf(x), cls: x.r.country === 'USA' ? 'c-us' : 'c-ca', text: fix(scoreOf(x), 1) })), { max: 100 });
    elScore.replaceChildren(
      h('p', { class: 'small' }, [h('strong', null, 'Formula: '), full
        ? `${pct(mp.wEmp * 100)} employment + ${pct(mp.wSalary * 100)} salary + ${pct(mp.wPayback * 100)} payback + ${pct(mp.wUSA * 100)} US location + ${pct(mp.wChance * 100)} admit chance + ${pct(mp.wFit * 100)} profile fit (×10).`
        : `employment, salary, payback and location in the workbook's proportions (${pct(mp.wEmp * 100)} : ${pct(mp.wSalary * 100)} : ${pct(mp.wPayback * 100)} : ${pct(mp.wUSA * 100)}), rescaled to 100. The private parts (admit chance ${pct(mp.wChance * 100)}, fit ${pct(mp.wFit * 100)}) are left out.`,
        Math.abs(wsum - 1) > 1e-6 ? h('span', { class: 'pill-s c-warn', style: 'margin-left:0.4rem' }, `weights sum to ${pct(wsum * 100)}`) : null, full ? [' ', privTag()] : null]),
      h('div', { class: 'ap-grid-2' }, [h('div', null, [h('h4', { class: 'opt-label' }, `Top 12 by ${full ? 'score' : 'public score'}`), bars, h('div', { class: 'ap-legend', style: 'margin-top:0.5rem' }, [h('span', null, [h('i', { class: 'sw c-us' }), 'US']), h('span', null, [h('i', { class: 'sw c-ca' }), 'Canada'])])]),
        h('div', null, [h('h4', { class: 'opt-label' }, 'How the method works'), h('ul', { class: 'obs' }, Object.entries(WB.scoringMethod).map(([k, v]) => h('li', null, [h('strong', null, k + ': '), v])))])]),
      h('h4', { class: 'opt-label' }, `All ${sRows.length} scored programs`), tblS,
      h('h4', { class: 'opt-label' }, 'Top 10: full cost and payback'), tblM,
      h('ul', { class: 'ap-note' }, (mp.notes || WB.masterParams.notes || []).map((n) => h('li', null, n))),
    );
    A.table(tblS, sCols, sRows, { sort: [sCols.findIndex((c) => /score/i.test(c.label)), -1], compact: true });
    A.table(tblM, mCols, mRows, { sort: [mCols.findIndex((c) => /score/i.test(c.label)), -1], compact: true });
  }

  /* US tax calculator: port of the dashboard's taxesOn */
  const rule = new Map(QN.tax.map((t) => [t.id, t]));
  const bracketTax = (amt, br) => { let t = 0; for (let i = 0; i < br.length; i++) { const lo = br[i][0], hi = i + 1 < br.length ? br[i + 1][0] : Infinity; if (amt > lo) t += ((Math.min(amt, hi) - lo) * br[i][1]) / 100; } return t; };
  function taxesOn(salary, state, local, fica) {
    const fed = rule.get('federal'), f = rule.get('fica'), s = rule.get(state);
    const federal = bracketTax(Math.max(0, salary - fed.deduction), fed.brackets);
    const ss = fica ? (Math.min(salary, f.ss_wage_base) * f.ss_rate + salary * f.medicare_rate + Math.max(0, salary - f.addl_medicare_threshold) * f.addl_medicare_rate) / 100 : 0;
    const stTaxable = Math.max(0, salary - (s.deduction || 0));
    let st = bracketTax(stTaxable, s.brackets || []);
    if (s.ny_recapture && salary > 107650) { const row = s.brackets.filter((b) => b[0] < stTaxable).pop(); const flat = (stTaxable * row[1]) / 100; st += Math.max(0, flat - st) * Math.min(1, (salary - 107650) / 50000); }
    st = Math.max(0, st - (s.credit || 0)) + (salary * (s.payroll_rate || 0)) / 100;
    let loc = 0;
    if (local) { const l = rule.get(local); loc = bracketTax(l.base === 'gross' ? salary : stTaxable, l.brackets); }
    return { federal, fica: ss, state: st, local: loc, total: federal + ss + st + loc };
  }
  const taxS = { salary: 150000, state: 'NY', local: 'NYC', fica: true, fips: '36061', wants: 20 };
  function drawTax() {
    const states = QN.tax.filter((t) => t.kind === 'state').map((t) => t.id), locals = QN.tax.filter((t) => t.kind === 'local').map((t) => t.id);
    const out = h('div');
    const sel = (k, opts, label) => { const e = h('select', null, opts.map(([v, t]) => h('option', { value: v, selected: String(taxS[k]) === String(v) }, t))); e.addEventListener('change', () => { taxS[k] = e.value; calc(); }); return h('label', null, [label, e]); };
    const num = (k, label, step) => { const e = h('input', { type: 'number', step, value: taxS[k] }); e.addEventListener('input', () => { const v = parseFloat(e.value); if (isFinite(v)) { taxS[k] = v; calc(); } }); return h('label', null, [label, e]); };
    const ficaBox = h('input', { type: 'checkbox', checked: taxS.fica });
    ficaBox.addEventListener('change', () => { taxS.fica = ficaBox.checked; calc(); });
    const presets = h('div', { class: 'opt-group' }, QN.programs.filter((p) => QN.places[p.id] && isNum(p.base)).sort((a, b) => (a.rank || 99) - (b.rank || 99)).slice(0, 10).map((p) => h('button', { type: 'button', class: 'chip', onclick: () => {
      const pl = QN.places[p.id]; taxS.salary = p.base; taxS.state = pl.state; taxS.local = pl.local || ''; taxS.fips = pl.fips; drawTax();
    } }, A.short(p))));
    function calc() {
      if (!rule.get(taxS.state)) { out.replaceChildren(h('p', { class: 'muted small' }, 'No tax rules for that state.')); return; }
      const t = taxesOn(taxS.salary, taxS.state, taxS.local || null, taxS.fica);
      const take = taxS.salary - t.total;
      const lw = QN.livingWage.find((l) => l.fips === taxS.fips);
      const need = lw ? lw.needs * (1 + taxS.wants / 100) : null;
      const bars = h('div');
      A.chart.bars(bars, [['Federal income tax', t.federal, 'c-a'], ['Social Security + Medicare', t.fica, 'c-b'], [`State (${taxS.state})`, t.state, 'c-c'], ['City / local', t.local, 'c-d'], ['Take-home', take, 'c-good']]
        .map(([label, v, cls]) => ({ label, value: v, cls, text: `${money(v)} · ${pct((100 * v) / taxS.salary, 1)}` })), { max: taxS.salary });
      out.replaceChildren(
        h('div', { class: 'kv' }, [[money(take / 12), 'Take-home per month'], [pct((100 * t.total) / taxS.salary, 1), 'Effective tax rate'],
          need != null ? [money(need / 12), `Living budget/month (MIT basic needs +${taxS.wants}%)`] : null,
          need != null ? [money((take - need) / 12), 'Left for the loan per month'] : null,
          need != null ? [inr(((take - need) / 12) * S.fx.USD), 'That surplus in ₹'] : null].filter(Boolean).map(([v, l]) => h('div', null, [h('b', null, v), h('span', null, l)]))),
        bars,
        h('p', { class: 'ap-note' }, `Single filer, ${rule.get('federal').year} brackets, standard deductions only. New York's recapture of its lower brackets above $107,650 is applied. Living budget: ${lw ? lw.area : '—'}, MIT Living Wage Calculator (one adult, no children, after tax). F-1/OPT workers are usually exempt from Social Security and Medicare for their first five calendar years in the US; untick the box to see that case.`),
      );
    }
    elTax.replaceChildren(
      h('div', { class: 'small muted', style: 'margin-bottom:0.4rem' }, 'Fill from a program (average base salary and location):'), presets,
      h('div', { class: 'assume-grid', style: 'margin-top:0.8rem' }, [
        num('salary', 'Salary (USD/yr)', 1000), sel('state', states.map((s) => [s, s]), 'State'), sel('local', [['', 'None'], ...locals.map((l) => [l, l])], 'City tax'),
        sel('fips', QN.livingWage.map((l) => [l.fips, l.area]), 'Work county (living budget)'), num('wants', 'Comfort margin over basic needs (%)', 5),
        h('label', { style: 'flex-direction:row;align-items:center;gap:0.4rem;margin-top:1.2rem' }, [ficaBox, 'Pay Social Security + Medicare (FICA)']),
      ]),
      out,
    );
    calc();
  }

  /* Canada */
  function drawCanada() {
    const pl = plan();
    const rows = WB.canada.map((r) => ({ r, c: C.canada(r, S.cadCanada), pers: pl && pl.canada && pl.canada[r.key] }));
    const cols = [
      { label: 'Program', cls: 'col-prog', get: (x) => x.r.school, fmt: (v, x) => progCell(x.r) },
      { label: 'City', get: (x) => x.r.city, fmt: (v, x) => `${v}, ${x.r.prov}` },
      { label: 'Format', get: (x) => x.r.format, fmt: (v, x) => h('span', null, [v, h('span', { class: 'sub' }, x.r.fundingStatus)]) },
      { label: 'Months', num: true, get: (x) => x.r.months },
      { label: 'Cost (CAD)', num: true, title: '(tuition + living per year) × months ÷ 12', get: (x) => x.c.L, fmt: (v) => money(v, 'CAD', true) },
      { label: 'Funding (CAD)', num: true, get: (x) => x.c.M, fmt: (v) => (v ? money(v, 'CAD', true) : '—') },
      { label: 'Net (CAD)', num: true, get: (x) => x.c.N, fmt: (v) => money(v, 'CAD', true) },
      { label: 'Net (₹ lakh)', num: true, get: (x) => x.c.O, fmt: (v) => fix(v, 1) },
      { label: 'Salary', num: true, get: (x) => x.r.salary, fmt: (v) => money(v, 'CAD', true) },
      { label: 'Employment /10', num: true, get: (x) => x.r.employment, fmt: (v) => fix(v, 1) },
    ];
    if (pl) cols.push({ label: 'Admit chance', num: true, get: (x) => x.pers && x.pers.chanceScore, fmt: (v, x) => (x.pers ? h('span', null, [`${fix(v, 1)}/10`, h('span', { class: 'sub' }, x.pers.chance)]) : '') });
    cols.push({ label: 'Deadline', get: (x) => x.r.deadline });
    const tbl = h('div', { class: 'table-scroll' }), tbl2 = h('div', { class: 'table-scroll' });
    const cols2 = [
      { label: 'Program', cls: 'col-prog', get: (x) => x.school, fmt: (v, x) => progCell(x) },
      { label: 'Format', get: (x) => x.format, fmt: (v, x) => h('span', null, [v, h('span', { class: 'sub' }, x.funding)]) },
      { label: 'Duration', get: (x) => x.duration },
      { label: 'Tuition', get: (x) => x.tuition },
      { label: 'Stipend', get: (x) => x.stipend },
      { label: 'Employment /10', num: true, get: (x) => x.employment, fmt: (v) => fix(v, 1) },
      { label: 'Prerequisites', get: (x) => x.prereq },
    ];
    if (pl) cols2.splice(1, 0, { label: 'Admit probability', num: true, get: (x) => pl.canadaTop && pl.canadaTop[x.key] && pl.canadaTop[x.key].probability, fmt: (v, x) => (isNum(v) ? h('span', { title: (pl.canadaTop[x.key] || {}).basis || '' }, pct(v * 100)) : '') });
    const funded = rows.filter((x) => x.c.M > 0).sort((a, b) => a.c.N - b.c.N);
    elCanada.replaceChildren(
      h('p', { class: 'small' }, [`Totals use ₹${S.cadCanada} per CAD, the workbook's Canada rate (editable in Assumptions). `, pl ? privTag() : null]),
      h('h4', { class: 'opt-label' }, 'Funded and thesis options: net cost'), tbl,
      funded.length ? h('ul', { class: 'obs' }, [h('li', null, [h('strong', null, 'Lowest net cost with funding: '), funded.slice(0, 3).map((x) => `${x.r.school} (₹${fix(x.c.O, 1)} L)`).join(', '), '. Funded thesis programs can cost a fraction of a US MFE, at the price of a longer, research-heavy degree.'])]) : null,
      h('h4', { class: 'opt-label' }, 'Course-based and professional programs'), tbl2,
      h('details', { class: 'ap-more' }, [h('summary', null, 'Notes on Canada'), h('ul', { class: 'obs' }, WB.canadaNotes.map((n) => h('li', null, [h('strong', null, n.topic + ': '), n.note, n.source ? [' ', h('a', { href: n.source, target: '_blank', rel: 'noopener' }, 'source ↗')] : null])))]),
    );
    A.table(tbl, cols, rows, { sort: [7, 1], compact: true });
    A.table(tbl2, cols2, WB.canadaTop, { sort: [pl ? 1 : 5, -1], compact: true });
  }

  function drawMethod() {
    const items = Object.entries(WB.method);
    elMethod.replaceChildren(
      h('ul', { class: 'obs' }, items.map(([k, v]) => h('li', null, [h('strong', null, k + ': '), v]))),
      h('details', { class: 'ap-more' }, [h('summary', null, `Sources (${WB.sources.length})`), h('ol', { class: 'src-list' }, WB.sources.map((s) => h('li', null, s.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.label || s.url) : s.label)))]),
      h('p', { class: 'ap-note' }, `Workbook data built ${WB.built}. Verified: at the default assumptions these formulas reproduce the workbook's cached values cell for cell (Ranked_Programs, Funding_Loan, ROI_Ranking, Master_Top10, Scoring_All_Programs and Canada_Funded_Shortlist).`),
    );
  }

  let raf = 0;
  function recompute() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { drawRanked(); drawRoi(); drawScore(); drawCanada(); }); }
  function drawAll() { loadS(); drawCallout(); drawAssumptions(); drawRanked(); drawEmi(); drawRoi(); drawScore(); drawTax(); drawCanada(); drawMethod(); }
  drawAll();
  let lastPlan = JSON.stringify(plan() || null);
  A.store.onChange(() => { const p = JSON.stringify(plan() || null); if (p !== lastPlan) { lastPlan = p; drawAll(); } });
  if (location.hash) { const t = document.querySelector(location.hash); if (t) setTimeout(() => t.scrollIntoView(), 50); }
})();
