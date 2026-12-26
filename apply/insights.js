/* Insights: market statistics and written observations, all computed from the QuantNet data at load time. */
(function () {
  'use strict';
  const A = window.AP, { h, QN, money, pct, int, isNum, median } = A;
  A.subnav('insights.html');
  document.querySelectorAll('.qn-date').forEach((e) => (e.textContent = (QN.meta.scraped || '').slice(0, 10)));

  const P = QN.programs, H = QN.history;
  const US = P.filter((p) => p.region === 'United States');
  const short = A.short;
  const signed = (v, d) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d == null ? 0 : d);
  const box = () => h('div');
  const out = document.getElementById('insights');
  function card(title, lead, chartEl, observations, note) {
    out.append(h('div', { class: 'ap-card' }, [
      h('h3', null, title), lead ? h('p', { class: 'small muted' }, lead) : null, chartEl,
      observations && observations.length ? h('ul', { class: 'obs' }, observations.map((o) => h('li', null, o))) : null,
      note ? h('p', { class: 'ap-note' }, note) : null,
    ]));
  }
  const B = (t) => h('strong', null, t);
  const list = (arr) => arr.map((p, i) => [i ? (i === arr.length - 1 ? ' and ' : ', ') : '', h('a', { href: A.programURL(p.id) }, short(p))]).flat();
  const latest = (s) => (s && s.length ? s[s.length - 1] : null);

  /* ---------- KPIs ---------- */
  const ranked = P.filter((p) => p.rank);
  const usWith = US.filter((p) => p.rank && isNum(p.accept));
  const appsYear = Math.max(...P.filter((p) => isNum(p.appsYear)).map((p) => p.appsYear));
  const appsLatest = P.filter((p) => p.appsYear >= appsYear - 1 && isNum(p.apps));
  document.getElementById('kpis').append(
    A.statTile(P.length, 'Programs tracked', `${new Set(P.map((p) => p.region)).size} regions · ${P.filter((p) => p.rankList && isNum(p.rankList.rank)).length} on QuantNet's current lists (US ${(QN.meta.rankEditions || {}).US || ''}, UK ${(QN.meta.rankEditions || {}).UK || ''})`),
    A.statTile(pct(median(usWith.map((p) => p.accept)), 1), 'Median acceptance rate', `${usWith.length} ranked US programs`),
    A.statTile(money(median(US.map((p) => p.base))), 'Median US base salary', `${US.filter((p) => isNum(p.base)).length} programs reporting`),
    A.statTile(money(median(US.map((p) => p.tuition))), 'Median US tuition', 'whole program'),
    A.statTile(int(appsLatest.reduce((s, p) => s + p.apps, 0)), 'Applications filed', `${appsLatest.length} programs, ${appsYear - 1}–${appsYear} cycles`),
  );

  /* ---------- T1. self-reported applications: admit rates and outcomes ---------- */
  const TM = QN.meta.tracker;
  if (TM) {
    const MIN = 15;
    const rows = P.filter((p) => p.trk && p.trk.recent && p.trk.recent.decided >= MIN).map((p) => ({ p, R: p.trk.recent, C: p.trk.current || {}, Al: p.trk.all }));
    const tbl = h('div', { class: 'table-scroll' });
    const nsub = (v, n) => (isNum(v) ? h('span', null, [pct(v), h('span', { class: 'sub' }, 'n=' + n)]) : '');
    A.table(tbl, [
      { label: 'Program', cls: 'col-prog', get: (x) => x.p.school, fmt: (v, x) => h('span', null, [h('a', { href: A.programURL(x.p.id) }, h('strong', null, x.p.school)), h('span', { class: 'sub' }, x.p.program)]) },
      { label: 'Admit rate', num: true, title: `Admitted (accepted or enrolled) ÷ (admitted + rejected), ${TM.recentFrom} to ${TM.currentCycle}`, get: (x) => x.R.admit_rate, fmt: (v, x) => nsub(v, x.R.decided) },
      { label: 'Indian applicants', num: true, title: 'Same rate for applicants from India (5+ decisions)', get: (x) => (x.R.india_decided >= 5 ? x.R.india_admit_rate : null), fmt: (v, x) => nsub(v, x.R.india_decided) },
      { label: 'International', num: true, title: 'Applicants from outside the program\'s country (5+ decisions)', get: (x) => (x.R.intl_decided >= 5 ? x.R.intl_admit_rate : null), fmt: (v, x) => nsub(v, x.R.intl_decided) },
      { label: TM.currentCycle + ' so far', num: true, title: 'Decisions posted this cycle, and applications still pending or waitlisted', get: (x) => x.C.reported || null, fmt: (v, x) => { if (!v) return ''; const w = (x.C.pending || 0) + (x.C.waitlisted || 0); return h('span', null, [x.C.decided ? `${x.C.admitted || 0} of ${x.C.decided} admitted` : 'No decisions', w ? h('span', { class: 'sub' }, w + ' waiting') : null]); } },
      { label: 'Admits\' GRE Q', num: true, title: 'Median GRE Quant reported by admitted applicants over the same cycles (5+ reports)', get: (x) => (x.R.admit_gre_n >= 5 ? x.R.admit_median_gre_quant : null), fmt: (v, x) => (isNum(v) ? h('span', null, [Math.round(v), h('span', { class: 'sub' }, 'n=' + x.R.admit_gre_n)]) : '') },
      { label: 'Days', num: true, title: 'Median days from submission to decision', get: (x) => x.R.median_decision_days, fmt: (v) => (isNum(v) ? Math.round(v) : '') },
      { label: 'Official', num: true, title: 'The program\'s own acceptance rate', get: (x) => x.p.accept, fmt: (v) => (isNum(v) ? pct(v, 1) : '') },
    ], rows, { sort: [1, 1], compact: true });
    const byRate = rows.slice().sort((a, b) => a.R.admit_rate - b.R.admit_rate);
    const ind = rows.filter((x) => x.R.india_decided >= 10 && isNum(x.R.india_admit_rate)).map((x) => ({ ...x, gap: x.R.india_admit_rate - x.R.admit_rate }));
    const indLow = ind.filter((x) => x.gap <= -8).sort((a, b) => a.gap - b.gap), indHigh = ind.filter((x) => x.gap >= 8).sort((a, b) => b.gap - a.gap);
    const cyc = TM.byCycle.filter((c) => c[3] >= 100).slice(-5);
    const cur = P.filter((p) => p.trk && p.trk.current).map((p) => p.trk.current);
    const curAdm = cur.reduce((s, c) => s + (c.admitted || 0), 0), curRej = cur.reduce((s, c) => s + (c.rejected || 0), 0), curWait = cur.reduce((s, c) => s + (c.pending || 0) + (c.waitlisted || 0), 0);
    const fast = rows.filter((x) => isNum(x.R.median_decision_days)).sort((a, b) => a.R.median_decision_days - b.R.median_decision_days);
    const lnk = (x, txt) => [h('a', { href: A.programURL(x.p.id) }, short(x.p)), txt];
    const join = (arr, f) => arr.map((x, i) => [i ? ', ' : '', ...f(x)]).flat();
    card('What applicants report: admit rates and outcomes', `${int(TM.applications)} applications self-reported on QuantNet's admissions tracker across ${TM.programs} programs. The table covers programs with ${MIN}+ decisions from ${TM.recentFrom} to ${TM.currentCycle}; it opens on the hardest first. Click a column to sort.`, tbl, [
      [B('Hardest on the tracker: '), ...join(byRate.slice(0, 4), (x) => lnk(x, ` (${pct(x.R.admit_rate)})`)), '. ', B('Most open: '), ...join(byRate.slice(-3).reverse(), (x) => lnk(x, ` (${pct(x.R.admit_rate)})`)), '.'],
      cyc.length >= 3 ? [B('Across all programs, by intake: '), cyc.map((c) => `Fall ${c[0]}: ${pct((100 * c[2]) / c[3])} admitted (${int(c[3])} decisions)`).join(' · '), '.'] : null,
      ind.length ? [B('Indian applicants: '), indLow.length ? ['admitted noticeably less often at ', ...join(indLow.slice(0, 4), (x) => lnk(x, ` (${pct(x.R.india_admit_rate)} vs ${pct(x.R.admit_rate)})`))] : 'no program admits them markedly less often', indHigh.length ? ['; more often at ', ...join(indHigh.slice(0, 3), (x) => lnk(x, ` (${pct(x.R.india_admit_rate)} vs ${pct(x.R.admit_rate)})`))] : '', '. Programs with 10+ decisions from India.'] : null,
      cur.length ? [B(`${TM.currentCycle} so far: `), `${int(curAdm)} admits, ${int(curRej)} rejections and ${int(curWait)} applications still waiting have been posted.`] : null,
      fast.length >= 6 ? [B('Fastest decisions: '), ...join(fast.slice(0, 3), (x) => lnk(x, ` (${Math.round(x.R.median_decision_days)} days)`)), '. ', B('Slowest: '), ...join(fast.slice(-3).reverse(), (x) => lnk(x, ` (${Math.round(x.R.median_decision_days)} days)`)), '.'] : null,
    ].filter(Boolean), `Self-reported, so the absolute rates run well above official ones (see "Do not trust tracker odds at face value" below); use them to compare programs and groups. Admitted counts accepted and enrolled; waitlists are not final and are left out. Tracker scraped ${(TM.scraped || '').slice(0, 10)}: ${int(TM.applications)} of the ${int(TM.onSite)} applications listed.`);
  }

  /* ---------- T2. reviews ---------- */
  if (TM && TM.reviews) {
    const MINR = 8;
    const rows = P.filter((p) => p.rv && p.rv.n >= MINR);
    const tbl = h('div', { class: 'table-scroll' });
    const st = (v) => (isNum(v) ? v.toFixed(2) : '');
    A.table(tbl, [
      { label: 'Program', cls: 'col-prog', get: (p) => p.school, fmt: (v, p) => h('span', null, [h('a', { href: A.programURL(p.id) }, h('strong', null, p.school)), h('span', { class: 'sub' }, p.program)]) },
      { label: 'Reviews', num: true, get: (p) => p.rv.n },
      { label: 'Rating', num: true, get: (p) => p.rv.avg, fmt: st },
      { label: 'Last 3 years', num: true, title: 'Average rating of reviews from the last three years', get: (p) => (p.rv.recentN >= 3 ? p.rv.recentAvg : null), fmt: (v, p) => (isNum(v) ? h('span', null, [v.toFixed(2), h('span', { class: 'sub' }, 'n=' + p.rv.recentN)]) : '') },
      { label: 'Career services', num: true, get: (p) => p.rv.career, fmt: st },
      { label: 'Courses', num: true, get: (p) => p.rv.courses, fmt: st },
      { label: 'Students', num: true, get: (p) => p.rv.students, fmt: st },
      { label: 'Recommend', num: true, title: 'Share of reviewers who would recommend the program (of those who answered)', get: (p) => (p.rv.recommendN >= 5 ? p.rv.recommendPct : null), fmt: (v, p) => (isNum(v) ? h('span', null, [pct(v), h('span', { class: 'sub' }, 'n=' + p.rv.recommendN)]) : '') },
    ], rows, { sort: [2, -1], compact: true });
    const withC = rows.filter((p) => isNum(p.rv.career) && p.rv.recommendN >= 5);
    const career = withC.slice().sort((a, b) => b.rv.career - a.rv.career);
    const moved = rows.filter((p) => p.rv.recentN >= 3 && isNum(p.rv.recentAvg)).map((p) => ({ p, d: p.rv.recentAvg - p.rv.avg }));
    const up = moved.filter((x) => x.d >= 0.3).sort((a, b) => b.d - a.d), down = moved.filter((x) => x.d <= -0.3).sort((a, b) => a.d - b.d);
    const rec = rows.filter((p) => p.rv.recommendN >= 5).sort((a, b) => a.rv.recommendPct - b.rv.recommendPct);
    const L = (p, t) => [h('a', { href: A.programURL(p.id) }, short(p)), t];
    const J = (arr, f) => arr.map((x, i) => [i ? ', ' : '', ...f(x)]).flat();
    const rk = P.filter((p) => p.rv && p.rv.n >= MINR && p.rankList && isNum(p.rankList.rank) && p.rankList.list === 'US');
    const rho = rk.length >= 8 ? A.spearman(rk.map((p) => -p.rankList.rank), rk.map((p) => p.rv.avg)) : null;
    card('What students say: reviews', `${int(TM.reviews)} reviews by students and graduates across ${TM.reviewPrograms} programs; the table lists those with ${MINR}+ reviews. Sub-ratings and "would recommend" come from QuantNet's newer review form, so they cover fewer reviews.`, tbl, [
      career.length ? [B('Best career services: '), ...J(career.slice(0, 3), (p) => L(p, ` (${p.rv.career.toFixed(2)})`)), '. ', B('Weakest: '), ...J(career.slice(-3).reverse(), (p) => L(p, ` (${p.rv.career.toFixed(2)})`)), '.'] : null,
      up.length || down.length ? [B('Recent reviews: '), up.length ? ['warmer at ', ...J(up.slice(0, 3), (x) => L(x.p, ` (${x.p.rv.recentAvg.toFixed(2)} vs ${x.p.rv.avg.toFixed(2)} overall)`))] : '', up.length && down.length ? '; ' : '', down.length ? ['cooler at ', ...J(down.slice(0, 3), (x) => L(x.p, ` (${x.p.rv.recentAvg.toFixed(2)} vs ${x.p.rv.avg.toFixed(2)})`))] : '', '.'] : null,
      rec.length ? [B('Least often recommended: '), ...J(rec.slice(0, 3), (p) => L(p, ` (${pct(p.rv.recommendPct)} of ${p.rv.recommendN})`)), '.'] : null,
      rho ? [B(Math.abs(rho.r) < 0.3 ? 'Ratings barely track the ranking: ' : 'Better-ranked programs are rated higher: '), `rank correlation ${rho.r.toFixed(2)} across ${rho.n} ranked US programs. Reviews measure satisfaction, not placement.`] : null,
    ].filter(Boolean), 'Reviews are written by people who chose to post, so a few reviews can swing a program\'s average. Each program page links to its reviews on QuantNet.');
  }

  /* ---------- 0. the latest QuantNet ranking: who moved, and the employer score ---------- */
  {
    const ED = QN.meta.rankEditions || {};
    const ed = ED.US, prevEd = ed ? ed - 1 : null;
    const list = P.filter((p) => p.rankList && p.rankList.list === 'US' && p.rankList.edition === ed);
    if (ed && list.length) {
      const prevRank = (p) => { const r = ((H[p.id] || {}).rank || []).find(([y]) => y === prevEd); return r ? r[1] : null; };
      const rows = list.map((p) => { const r = p.rankList, pr = prevRank(p); return { p, r, rank: r.rank, prev: pr, move: isNum(r.rank) && isNum(pr) ? pr - r.rank : null }; });
      const ranked = rows.filter((x) => isNum(x.rank)).sort((a, b) => a.rank - b.rank);
      const climbers = ranked.filter((x) => x.move > 0).sort((a, b) => b.move - a.move);
      const fallers = ranked.filter((x) => x.move < 0).sort((a, b) => a.move - b.move);
      const entrants = ranked.filter((x) => x.prev == null);
      const inList = new Set(ranked.map((x) => x.p.id));
      const dropped = US.filter((p) => prevRank(p) != null && !inList.has(p.id));
      const mv = (x) => (x.prev == null ? h('span', { class: 'mv mv-new' }, 'New') : x.move > 0 ? h('span', { class: 'mv mv-up', title: `Up ${x.move} from #${x.prev}` }, `▲ ${x.move}`) : x.move < 0 ? h('span', { class: 'mv mv-down', title: `Down ${-x.move} from #${x.prev}` }, `▼ ${-x.move}`) : h('span', { class: 'mv' }, '='));
      const tbl = h('div', { class: 'table-scroll' });
      A.table(tbl, [
        { label: `${ed} rank`, num: true, get: (x) => x.rank, fmt: (v) => (isNum(v) ? '#' + v : 'NR') },
        { label: 'Program', cls: 'col-prog', get: (x) => x.p.school, fmt: (v, x) => h('span', null, [h('a', { href: A.programURL(x.p.id) }, h('strong', null, x.p.school)), h('span', { class: 'sub' }, x.p.program)]) },
        { label: `${prevEd}`, num: true, title: `Rank in the ${prevEd} edition`, get: (x) => x.prev, fmt: (v) => (isNum(v) ? '#' + v : '—') },
        { label: 'Move', num: true, get: (x) => (x.prev == null ? 99 : x.move), fmt: (v, x) => (isNum(x.rank) ? mv(x) : '') },
        { label: 'Score', num: true, get: (x) => x.r.score },
        { label: 'Employer score', num: true, title: 'New in the 2027 edition: how strongly employers recruit from the program', get: (x) => x.r.employer, fmt: (v) => (isNum(v) ? v.toFixed(1) : '') },
        { label: 'US pay', num: true, title: 'Average US compensation: base salary plus signing bonus', get: (x) => x.r.comp, fmt: (v) => (isNum(v) ? money(v, 'USD', true) : '') },
        { label: 'Base', num: true, get: (x) => x.r.base, fmt: (v) => (isNum(v) ? money(v, 'USD', true) : '') },
        { label: 'Peer', num: true, title: 'Peer assessment score (out of 5)', get: (x) => x.r.peer, fmt: (v) => (isNum(v) ? v.toFixed(1) : '') },
      ], rows, { sort: [0, 1], compact: true });
      const moveList = (arr) => arr.map((x, i) => [i ? ', ' : '', h('a', { href: A.programURL(x.p.id) }, short(x.p)), ` (#${x.prev} → #${x.rank})`]).flat();
      card(`The ${ed} QuantNet ranking: who moved`, `QuantNet's ${ed} US list against its ${prevEd} edition. Click a column to sort.`, tbl, [
        [B(`${ranked.length} ranked programs`), ` (${rows.length - ranked.length} listed without a rank). The top five are ${ranked.slice(0, 5).every((x) => x.move === 0) ? 'unchanged' : 'reshuffled'}: `, ...list.length ? ranked.filter((x) => x.rank <= 5).sort((a, b) => a.rank - b.rank).map((x, i) => [i ? ', ' : '', short(x.p)]).flat() : [], '.'],
        climbers.length ? [B('Climbers: '), ...moveList(climbers.slice(0, 4)), '.'] : null,
        fallers.length ? [B('Fallers: '), ...moveList(fallers.slice(0, 4)), '.'] : null,
        entrants.length ? [B('New to the list: '), ...entrants.map((x, i) => [i ? ', ' : '', h('a', { href: A.programURL(x.p.id) }, short(x.p)), ` (#${x.rank})`]).flat(), '.'] : null,
        dropped.length ? [B(`Ranked in ${prevEd}, not in ${ed}: `), ...dropped.map((p, i) => [i ? ', ' : '', h('a', { href: A.programURL(p.id) }, short(p)), ` (was #${prevRank(p)})`]).flat(), '.'] : null,
      ].filter(Boolean), `The UK list is still the ${ED.UK} edition; QuantNet has not published a ${ed} UK ranking yet. Scraped ${(QN.meta.scraped || '').slice(0, 10)}.`);

      // employer score vs overall score, and what signing bonuses add
      const pts = ranked.filter((x) => isNum(x.r.employer) && isNum(x.r.score));
      if (pts.length >= 6) {
        const rho = A.spearman(pts.map((x) => x.r.employer), pts.map((x) => x.r.score));
        const gapOf = (x) => x.r.employer - x.r.score;
        const under = pts.slice().sort((a, b) => gapOf(b) - gapOf(a)), over = under.slice().reverse();
        const el = box();
        A.chart.scatter(el, pts.map((x) => ({ id: x.p.id, x: x.r.employer, y: x.r.score, label: short(x.p), cls: A.regionCls(x.p.region),
          tip: [A.name(x.p), `#${x.rank} overall, score ${x.r.score}`, `Employer score ${x.r.employer.toFixed(1)}`, isNum(x.r.comp) ? `US pay ${money(x.r.comp)} (base ${money(x.r.base)})` : ''].filter(Boolean) })),
        { xLabel: 'Employer score', yLabel: 'Overall score', xMin: 0, xMax: 100, yMin: 0, yMax: 100, ref: 'diag', onClick: (p) => (location.href = A.programURL(p.id)),
          labels: new Set(under.slice(0, 3).concat(over.slice(0, 3)).concat(pts.filter((x) => x.rank <= 3)).map((x) => x.p.id)) });
        const withComp = ranked.filter((x) => isNum(x.r.comp) && isNum(x.r.base));
        const extra = withComp.map((x) => x.r.comp - x.r.base);
        const topPay = withComp.slice().sort((a, b) => b.r.comp - a.r.comp);
        card(`The new employer score, and pay with signing bonuses`, `${ed} adds an employer score and average US compensation (base salary plus signing bonus). Points below the dashed line have a stronger employer score than their overall score suggests.`, el, [
          [B(Math.abs(rho.r) >= 0.6 ? 'Employer score mostly agrees with the overall ranking: ' : 'Employer score often disagrees with the overall ranking: '), `rank correlation ${rho.r.toFixed(2)} across ${rho.n} programs.`],
          [B('Stronger with employers than their rank: '), ...under.slice(0, 3).map((x, i) => [i ? ', ' : '', h('a', { href: A.programURL(x.p.id) }, short(x.p)), ` (#${x.rank}, employer ${x.r.employer.toFixed(0)})`]).flat(), '.'],
          [B('Ranked above their employer pull: '), ...over.slice(0, 3).map((x, i) => [i ? ', ' : '', h('a', { href: A.programURL(x.p.id) }, short(x.p)), ` (#${x.rank}, employer ${x.r.employer.toFixed(0)})`]).flat(), '. Peer reputation, selectivity and pay carry them.'],
          withComp.length ? [B('Signing bonuses: '), `they add a median ${money(median(extra))} to base pay across ${withComp.length} programs. Highest total: `, ...topPay.slice(0, 3).map((x, i) => [i ? ', ' : '', h('a', { href: A.programURL(x.p.id) }, short(x.p)), ` (${money(x.r.comp, 'USD', true)})`]).flat(), '.'] : null,
        ].filter(Boolean));
      }
    }
  }

  /* ---------- 1. selectivity vs pay ---------- */
  {
    const pts = US.filter((p) => isNum(p.accept) && isNum(p.base));
    const rho = A.spearman(pts.map((p) => p.accept), pts.map((p) => p.base));
    const mA = median(pts.map((p) => p.accept)), mS = median(pts.map((p) => p.base));
    const gems = pts.filter((p) => p.accept > mA && p.base > mS).sort((a, b) => b.base - a.base);
    const top = new Set(pts.filter((p) => p.rank && p.rank <= 6).map((p) => p.id).concat(gems.slice(0, 3).map((p) => p.id)));
    const el = box();
    A.chart.scatter(el, pts.map((p) => ({ id: p.id, x: p.accept, y: p.base, label: short(p), cls: A.regionCls(p.region), hi: gems.includes(p),
      tip: [A.name(p), `Acceptance ${pct(p.accept, 1)} (${p.admYear || ''})`, `Base salary ${money(p.base)}`, p.rank ? `QuantNet US #${p.rank}` : 'Unranked'] })),
    { xLabel: 'Acceptance rate (%)', yLabel: 'Average base salary (USD)', xMin: 0, xFmt: (v) => v + '%', yFmt: (v) => money(v, 'USD', true), labels: top, onClick: (p) => (location.href = A.programURL(p.id)) });
    card('Selectivity and pay', 'US programs with both figures. Each dot is a program; outlined dots pay above the median while admitting above the median rate.', el, [
      rho.r == null ? null : [B(Math.abs(rho.r) >= 0.6 ? 'Selective programs pay more, and the link is strong: ' : Math.abs(rho.r) >= 0.3 ? 'Selective programs tend to pay more: ' : 'Selectivity says little about pay: '),
        `the rank correlation (Spearman) between acceptance rate and base salary is ${rho.r.toFixed(2)} across ${rho.n} programs. ` + (Math.abs(rho.r) >= 0.6 ? 'Part of that is the employers recruiting at the most selective programs, part is who those programs admit.' : 'Other factors (location, curriculum, cohort size) matter at least as much.')],
      [B('Best odds-to-pay trade-offs: '), ...list(gems.slice(0, 5)), ` pay more than the median (${money(mS)}) while admitting more than the median share of applicants (${pct(mA, 1)}).`],
      [B('Most selective: '), ...list(pts.slice().sort((a, b) => a.accept - b.accept).slice(0, 4)), ' each admit under ', pct(Math.ceil(pts.slice().sort((a, b) => a.accept - b.accept)[3].accept), 0), ' of applicants.'],
    ].filter(Boolean), 'Acceptance from each program\'s latest admissions year; salary from its latest outcomes year. Click a dot to open the program.');
  }

  /* ---------- 2. value: tuition vs salary ---------- */
  {
    const pts = P.map((p) => ({ p, s: A.salaryUSD(p), t: A.tuitionUSD(p) })).filter((x) => isNum(x.s) && isNum(x.t) && x.t > 0);
    pts.forEach((x) => (x.r = x.s / x.t));
    const best = pts.slice().sort((a, b) => b.r - a.r), maxT = Math.max(...pts.map((x) => x.t));
    const el = box();
    A.chart.scatter(el, pts.map((x) => ({ id: x.p.id, x: x.t, y: x.s, label: short(x.p), cls: A.regionCls(x.p.region),
      tip: [A.name(x.p), `Tuition ${money(x.p.tuition, x.p.tuitionCur)}`, `Base salary ${money(x.p.base, x.p.salaryCur)}`, `Salary ÷ tuition ${x.r.toFixed(2)}×`] })),
    { xLabel: 'Tuition, whole program (USD)', yLabel: 'First-year base salary (USD)', xMin: 0, yMin: 0, xFmt: (v) => money(v, 'USD', true), yFmt: (v) => money(v, 'USD', true),
      refLine: [0, 0, maxT, maxT, 'salary = tuition'], labels: new Set(best.slice(0, 4).concat(best.slice(-3)).map((x) => x.p.id)),
      legend: [['c-us', 'United States'], ['c-uk', 'UK & Europe'], ['c-ca', 'Canada']].filter(([c]) => pts.some((x) => A.regionCls(x.p.region) === c)), onClick: (p) => (location.href = A.programURL(p.id)) });
    const ukMed = median(pts.filter((x) => x.p.region === 'UK & Europe').map((x) => x.r)), usMed = median(pts.filter((x) => x.p.region === 'United States').map((x) => x.r));
    card('What the degree costs against what it pays', 'First-year base salary against whole-program tuition, converted to USD. Above the dashed line, one year of base pay covers the tuition.', el, [
      [B('Best salary per tuition dollar: '), ...best.slice(0, 5).map((x, i) => [i ? ', ' : '', h('a', { href: A.programURL(x.p.id) }, short(x.p)), ` (${x.r.toFixed(1)}×)`]).flat(), '.'],
      [B('Weakest: '), ...best.slice(-3).reverse().map((x, i) => [i ? ', ' : '', h('a', { href: A.programURL(x.p.id) }, short(x.p)), ` (${x.r.toFixed(2)}×)`]).flat(), ', where tuition is at or above a year of base pay.'],
      ukMed && usMed ? [B('UK vs US: '), `the median UK program returns ${ukMed.toFixed(2)}× its tuition in first-year base pay against ${usMed.toFixed(2)}× in the US. UK programs are shorter and cheaper, but UK salaries are lower too.`] : null,
    ].filter(Boolean), 'Excludes living costs, taxes and bonuses; the Costs, loan & ROI page accounts for all three.');
  }

  /* ---------- 3. applications trend (chain index) ---------- */
  {
    const years = [...new Set(Object.values(H).flatMap((x) => (x.apps || []).map((p) => p[0])))].sort();
    const idx = [], counts = [];
    let level = 100;
    years.forEach((y, i) => {
      if (i === 0) return;
      let a = 0, b = 0, n = 0;
      Object.values(H).forEach((x) => { const s = x.apps || []; const p0 = s.find((q) => q[0] === years[i - 1]), p1 = s.find((q) => q[0] === y); if (p0 && p1 && p0[1] > 0) { a += p0[1]; b += p1[1]; n++; } });
      if (n >= 15) { level *= b / a; idx.push([y, level]); counts.push([y, n]); }
    });
    const base = idx.find((p) => p[0] === 2015) || idx[0];
    const series = idx.map(([y, v]) => [y, (v / base[1]) * 100]);
    const el = box();
    A.chart.lines(el, [{ name: `Applications index (${base[0]} = 100)`, cls: 'c-a', points: series.filter((p) => p[0] >= base[0]) }], { yFmt: (v) => Math.round(v), height: 300, width: 520 });
    const growth = P.map((p) => ({ p, g: A.growth((H[p.id] || {}).apps, 5) })).filter((x) => x.g);
    const up = growth.slice().sort((a, b) => b.g.cagr - a.g.cagr);
    const el2 = box();
    A.chart.bars(el2, up.slice(0, 10).map((x) => ({ label: short(x.p), href: A.programURL(x.p.id), value: x.g.cagr, cls: A.regionCls(x.p.region), text: '+' + x.g.cagr.toFixed(0) + '%/yr', title: `${x.g.from[1]} → ${x.g.to[1]} applications (${x.g.from[0]}–${x.g.to[0]})` })));
    const falling = growth.filter((x) => x.g.cagr < 0);
    const last5 = series.filter((p) => p[0] >= series[series.length - 1][0] - 5);
    const wrap = h('div', { class: 'ap-grid-2' }, [h('div', null, [h('h4', { class: 'opt-label' }, 'Applications across programs'), el]), h('div', null, [h('h4', { class: 'opt-label' }, 'Fastest-growing (5-year annual rate)'), el2])]);
    const chg5 = last5.length > 1 ? (last5[last5.length - 1][1] / last5[0][1] - 1) * 100 : 0;
    const peakPt = series.reduce((m, p) => (p[1] > m[1] ? p : m), series[0]);
    card(chg5 > 5 ? 'Demand keeps rising' : chg5 < -5 ? 'Demand has cooled from its peak' : 'Demand has levelled off', 'Year-on-year change in applications, chained across the programs that reported both years, so programs entering or leaving the data do not distort the trend.', wrap, [
      last5.length > 1 ? [B(`Applications ${chg5 >= 0 ? 'rose' : 'fell'} ${Math.abs(chg5).toFixed(0)}%`), ` over ${last5[last5.length - 1][0] - last5[0][0]} years (${last5[0][0]}–${last5[last5.length - 1][0]}) on a like-for-like basis` +
        (peakPt[0] < last5[last5.length - 1][0] ? `, after peaking in ${peakPt[0]} at ${Math.round(peakPt[1])} on the index (${base[0]} = 100).` : '.')] : null,
      [B(`${growth.length - falling.length} of ${growth.length}`), ' programs with five years of data grew applications; the median program changed ', B(`${signed(median(growth.map((x) => x.g.cagr)), 1)}% a year`), '.'],
      chg5 < 0 ? [B('What it means for you: '), 'fewer applicants per seat at many programs. Acceptance rates have risen where class sizes held steady (see the next chart).'] : null,
      falling.length ? [B('Shrinking applicant pools: '), ...list(falling.sort((a, b) => a.g.cagr - b.g.cagr).slice(0, 4).map((x) => x.p)), '. Falling demand can mean easier admission.'] : null,
    ].filter(Boolean), `Programs per year in the index: ${counts.slice(-6).map(([y, n]) => `${y}: ${n}`).join(', ')}.`);
  }

  /* ---------- 4. acceptance + salary over time ---------- */
  {
    const perYear = (key, min) => {
      const by = {};
      Object.entries(H).forEach(([id, x]) => (x[key] || []).forEach(([y, v]) => { const p = A.byId.get(+id); if (p && p.region === 'United States') (by[y] = by[y] || []).push(v); }));
      return Object.entries(by).filter(([, v]) => v.length >= min).map(([y, v]) => [+y, median(v)]).sort((a, b) => a[0] - b[0]);
    };
    const acc = perYear('accept', 8), base = perYear('base', 8), addl = perYear('addl', 6);
    const e1 = box(), e2 = box();
    A.chart.lines(e1, [{ name: 'Median acceptance rate', cls: 'c-a', points: acc }], { yMin: 0, yFmt: (v) => Math.round(v) + '%', tipFmt: (v) => v.toFixed(1) + '%', height: 300, width: 520 });
    A.chart.lines(e2, [{ name: 'Median base salary', cls: 'c-a', points: base }, { name: 'Median additional pay', cls: 'c-b', points: addl }], { yMin: 0, yFmt: (v) => money(v, 'USD', true), height: 300, width: 520 });
    const a0 = acc.find((p) => p[0] >= acc[acc.length - 1][0] - 10) || acc[0], a1 = latest(acc), b0 = base.find((p) => p[0] >= base[base.length - 1][0] - 5) || base[0], b1 = latest(base);
    // like-for-like: programs reporting acceptance in both a0 and a1 years
    const both = US.map((p) => { const s = (H[p.id] || {}).accept || []; const x = s.find((q) => q[0] === a0[0]), y = s.find((q) => q[0] === a1[0]); return x && y ? y[1] - x[1] : null; }).filter(isNum);
    const accUp = a1[1] > a0[1] + 2, accDown = a1[1] < a0[1] - 2, payUp = b1[1] > b0[1];
    card(`${accUp ? 'Getting in has become easier' : accDown ? 'Getting in has become harder' : 'Selectivity is steady'}; pay is ${payUp ? 'rising' : 'flat'}`, 'Medians across US programs reporting each year (at least 8 programs for a year to count).', h('div', { class: 'ap-grid-2' }, [h('div', null, [h('h4', { class: 'opt-label' }, 'Acceptance rate'), e1]), h('div', null, [h('h4', { class: 'opt-label' }, 'Compensation (USD)'), e2])]), [
      a0 && a1 ? [B('Acceptance: '), `the median US program admitted ${pct(a0[1], 1)} of applicants in ${a0[0]} and ${pct(a1[1], 1)} in ${a1[0]}.` +
        (both.length >= 5 ? ` Among the ${both.length} programs reporting both years, the median change is ${signed(median(both), 1)} points, so this is ${Math.sign(median(both)) === Math.sign(a1[1] - a0[1]) ? 'a real shift, not just a change in which programs report' : 'partly a change in which programs report'}.` : '')] : null,
      b0 && b1 ? [B('Base pay: '), `median base salary went from ${money(b0[1])} (${b0[0]}) to ${money(b1[1])} (${b1[0]}), ${(((b1[1] / b0[1]) ** (1 / Math.max(1, b1[0] - b0[0])) - 1) * 100).toFixed(1)}% a year.`] : null,
      latest(addl) ? (() => { const r = (latest(addl)[1] / b1[1]) * 100; return [B(r >= 15 ? 'Bonuses are a big part of pay: ' : 'Bonuses are modest for most graduates: '), `median additional pay is ${money(latest(addl)[1])} (${latest(addl)[0]}), about ${Math.round(r)}% on top of base. Use total compensation, not base alone, when comparing programs.`]; })() : null,
    ].filter(Boolean));
  }

  /* ---------- 5. placement ---------- */
  {
    const lastY = Math.max(...Object.values(H).map((x) => (latest(x.emp3) || [0])[0]));
    const all = P.map((p) => { const x = H[p.id] || {}; const e3 = latest(x.emp3); if (!e3) return null; const eg = (x.empGrad || []).find((q) => q[0] === e3[0]); return { p, year: e3[0], emp3: e3[1], empGrad: eg ? eg[1] : null }; }).filter(Boolean);
    const pts = all.filter((x) => x.year >= lastY - 2).sort((a, b) => b.emp3 - a.emp3);
    const el = box();
    A.chart.bars(el, pts.slice(0, 12).concat(pts.length > 18 ? pts.slice(-6) : []).map((x) => ({ label: short(x.p), href: A.programURL(x.p.id), value: x.emp3, cls: A.regionCls(x.p.region), text: pct(x.emp3) + (isNum(x.empGrad) ? ` (${pct(x.empGrad)} at grad.)` : ''), title: `${A.name(x.p)}, class of ${x.year}` })), { max: 100 });
    const gap = pts.filter((x) => isNum(x.empGrad)).map((x) => x.emp3 - x.empGrad);
    card('Placement after graduation', `Share employed three months after graduation, latest report from ${lastY - 2}–${lastY}: the 12 strongest and the 6 weakest programs. ${all.length - pts.length} programs whose latest figure is older are left out.`, el, [
      [B(`${pts.filter((p) => p.emp3 >= 90).length} of ${pts.length}`), ` programs place 90% or more within three months; the median is ${pct(median(pts.map((p) => p.emp3)))}.`],
      [B('The first three months matter: '), `employment rises a median ${median(gap).toFixed(0)} points between graduation and three months, so a low at-graduation figure is not the end of the story.`],
      [B('Watch the bottom: '), ...list(pts.slice(-3).reverse().map((x) => x.p)), ` placed ${pct(pts[pts.length - 3].emp3)} or fewer at three months in their latest report, a real risk if you are borrowing. Low response rates can drag these figures down, so ask the program how many graduates replied.`],
    ]);
  }

  /* ---------- 6. class composition ---------- */
  {
    const share = (a, b) => { if (!a || !b) return null; const y = latest(a); const o = b.find((x) => x[0] === y[0]); return o && y[1] + o[1] > 0 ? (100 * y[1]) / (y[1] + o[1]) : null; };
    const pts = P.map((p) => { const x = H[p.id] || {}; return { p, intl: share(x.intl, x.residents), women: share(x.women, x.men) }; }).filter((x) => isNum(x.intl) && isNum(x.women));
    const el = box();
    A.chart.scatter(el, pts.map((x) => ({ id: x.p.id, x: x.intl, y: x.women, label: short(x.p), cls: A.regionCls(x.p.region), tip: [A.name(x.p), `International ${pct(x.intl)}`, `Women ${pct(x.women)}`] })),
      { xLabel: 'International students (%)', yLabel: 'Women (%)', xMin: 0, xMax: 100, yMin: 0, xFmt: (v) => v + '%', yFmt: (v) => v + '%', onClick: (p) => (location.href = A.programURL(p.id)),
        labels: new Set(pts.filter((x) => x.p.rank && x.p.rank <= 5).map((x) => x.p.id)), legend: [['c-us', 'United States'], ['c-uk', 'UK & Europe'], ['c-ca', 'Canada'], ['c-as', 'Asia & Australia']].filter(([c]) => pts.some((x) => A.regionCls(x.p.region) === c)) });
    const mi = median(pts.map((x) => x.intl));
    card('Who is in the room', 'Latest incoming class, by residency and gender.', el, [
      [B('International students are the norm: '), `the median class is ${pct(mi)} international, and ${pts.filter((x) => x.intl >= 50).length} of ${pts.length} programs are majority international. An Indian applicant competes mostly with other international applicants.`],
      [B('Women remain a minority: '), `median ${pct(median(pts.map((x) => x.women)))} of the class; only ${pts.filter((x) => x.women >= 40).length} programs reach 40%.`],
    ]);
  }

  /* ---------- 7. tracker vs official ---------- */
  {
    const pts = P.map((p) => ({ p, t: A.trackerRate(p) })).filter((x) => x.t && isNum(x.p.accept) && x.t.n >= 10);
    const el = box();
    A.chart.scatter(el, pts.map((x) => ({ id: x.p.id, x: x.p.accept, y: x.t.rate, label: short(x.p), cls: A.regionCls(x.p.region), tip: [A.name(x.p), `Official ${pct(x.p.accept, 1)}`, `Tracker ${pct(x.t.rate)} of ${x.t.n} decisions`] })),
      { xLabel: 'Official acceptance rate (%)', yLabel: 'Tracker admit rate (%)', xMin: 0, yMin: 0, xMax: 100, yMax: 100, xFmt: (v) => v + '%', yFmt: (v) => v + '%', ref: 'diag', onClick: (p) => (location.href = A.programURL(p.id)),
        labels: new Set(pts.slice().sort((a, b) => (b.t.rate - b.p.accept) - (a.t.rate - a.p.accept)).slice(0, 4).map((x) => x.p.id)) });
    const above = pts.filter((x) => x.t.rate > x.p.accept);
    const ratio = median(pts.map((x) => x.t.rate / Math.max(0.5, x.p.accept)));
    card('Do not trust tracker odds at face value', 'QuantNet\'s community tracker against each program\'s official acceptance rate (programs with 10+ tracker decisions).', el, [
      [B(`${above.length} of ${pts.length}`), ` programs show a higher admit rate on the tracker than officially; the median tracker rate is ${ratio.toFixed(1)}× the official one.`],
      [B('Why: '), 'applicants who post results are a self-selected, stronger-than-average group, and admits are more likely to report. Use the tracker for timing and for comparing programs, not as your personal odds.'],
    ]);
  }

  /* ---------- 8. decision timeline (NYU Tandon) ---------- */
  {
    const T = QN.timelines;
    const rows = T.entries.map((e) => {
      const sub = e.events.find((x) => x[0] === 'Submitted');
      const dec = e.events.filter((x) => /Accepted|Rejected|Waitlisted/.test(x[0])).sort((a, b) => a[1].localeCompare(b[1]))[0];
      const outcome = /Accepted|Enrolled/.test(e.status) ? 'Admitted' : e.status === 'Rejected' ? 'Rejected' : e.status === 'Waitlisted' ? 'Waitlisted' : 'Pending';
      const days = sub && dec ? Math.round((new Date(dec[1]) - new Date(sub[1])) / 864e5) : null;
      return { cycle: e.cycle, outcome, sub: sub && sub[1], dec: dec && dec[1], days };
    });
    const done = rows.filter((r) => isNum(r.days) && r.days >= 0 && r.days < 300);
    const binsOf = (arr) => { const out = []; for (let d = 0; d < 180; d += 15) out.push({ label: `${d}–${d + 14} days`, short: `${d}`, n: arr.filter((r) => r.days >= d && r.days < d + 15).length }); out.push({ label: '180+ days', short: '180+', n: arr.filter((r) => r.days >= 180).length }); return out; };
    const adm = done.filter((r) => r.outcome === 'Admitted'), rej = done.filter((r) => r.outcome === 'Rejected');
    const e1 = box(), e2 = box();
    A.chart.hist(e1, binsOf(adm), { cls: 'c-good', unit: 'admits', xLabel: 'Days from submission to decision: admitted', height: 260, width: 520 });
    A.chart.hist(e2, binsOf(rej), { cls: 'c-bad', unit: 'rejections', xLabel: 'Days from submission to decision: rejected', height: 260, width: 520 });
    const months = {}; done.forEach((r) => { const m = r.dec.slice(5, 7); months[m] = (months[m] || 0) + 1; });
    const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const peak = Object.entries(months).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([m]) => MN[+m - 1]);
    const early = done.filter((r) => r.sub && +r.sub.slice(5, 7) >= 9 && +r.sub.slice(5, 7) <= 12), late = done.filter((r) => r.sub && +r.sub.slice(5, 7) >= 1 && +r.sub.slice(5, 7) <= 4);
    const admitShare = (arr) => (arr.length ? (100 * arr.filter((r) => r.outcome === 'Admitted').length) / arr.length : null);
    card(`How long decisions take: ${T.program}`, `${rows.length} QuantNet tracker timelines across ${[...new Set(rows.map((r) => r.cycle))].join(', ')}; ${done.length} have both a submission and a decision date.`,
      h('div', { class: 'ap-grid-2' }, [e1, e2]), [
        [B('Typical wait: '), `admits heard back after a median ${median(adm.map((r) => r.days))} days, rejections after ${median(rej.map((r) => r.days))} days. Half of all admits arrived within ${median(adm.map((r) => r.days))} days and 80% within ${Math.round(A.quantile(adm.map((r) => r.days), 0.8))}.`],
        [B('Decision season: '), `most decisions land in ${peak.join(' and ')}.`],
        early.length >= 10 && late.length >= 10 ? [B('Apply early: '), `${pct(admitShare(early))} of tracker applicants who submitted between September and December were admitted, against ${pct(admitShare(late))} of those who submitted between January and April.`] : null,
      ].filter(Boolean), 'Self-reported tracker data, so it shares the selection bias described above. Waitlist-then-reject sequences are counted at the first decision.');
  }

  /* ---------- 9. employer mix ---------- */
  {
    const agg = {}; let progs = 0;
    P.forEach((p) => { if (p.mix && p.mix.items.length) { progs++; p.mix.items.forEach((m) => (agg[m.type] = (agg[m.type] || 0) + m.n)); } });
    const tot = Object.values(agg).reduce((a, b) => a + b, 0);
    const rows = Object.entries(agg).sort((a, b) => b[1] - a[1]);
    if (rows.length) {
      const el = box();
      A.chart.bars(el, rows.map(([t, n], i) => ({ label: t, value: (100 * n) / tot, cls: ['c-a', 'c-b', 'c-c', 'c-d'][i % 4], text: `${((100 * n) / tot).toFixed(0)}% (${n})` })), { max: 100 });
      const prop = P.filter((p) => p.mix && p.mix.items.some((m) => /Prop trading/.test(m.type))).map((p) => ({ p, s: p.mix.items.find((m) => /Prop trading/.test(m.type)).pct })).sort((a, b) => b.s - a.s);
      card('Where graduates are hired', `Named employers pooled across the ${progs} programs that list an employer mix.`, el, [
        [B(`${rows[0][0]}`), ` account for ${((100 * rows[0][1]) / tot).toFixed(0)}% of named employers.`],
        prop.length ? [B('For trading roles, '), ...prop.slice(0, 4).map((x, i) => [i ? ', ' : '', h('a', { href: A.programURL(x.p.id) }, short(x.p)), ` (${x.s}%)`]).flat(), ' have the highest share of prop trading / market-making employers.'] : null,
      ].filter(Boolean), 'Shares of listed employers, not of graduates; programs list employers inconsistently.');
    }
  }

  /* ---------- 10. rank stability ---------- */
  {
    const top = US.filter((p) => p.rank && p.rank <= 8).sort((a, b) => a.rank - b.rank);
    const cls = ['c-a', 'c-b', 'c-c', 'c-d'];
    const el = box();
    const ser = top.slice(0, 4).map((p, i) => ({ name: short(p), cls: cls[i], points: ((H[p.id] || {}).rank || []).filter(([y]) => y >= 2015).map(([y, v]) => [y, -v]) }));
    A.chart.lines(el, ser, { yFmt: (v) => (v === 0 ? '' : '#' + Math.abs(Math.round(v))), tipFmt: (v) => '#' + Math.abs(v), height: 240 });
    const moves = US.map((p) => { const r = (H[p.id] || {}).rank || []; const a = r.find(([y]) => y >= 2020), b = latest(r); return a && b && b[0] > a[0] ? { p, from: a, to: b, d: a[1] - b[1] } : null; }).filter(Boolean).sort((a, b) => b.d - a.d);
    card('Rankings move', 'QuantNet US rank since 2015 for today\'s top four (higher on the chart is better).', el, [
      moves.length ? [B('Biggest climbers since 2020: '), ...moves.slice(0, 3).map((m, i) => [i ? ', ' : '', h('a', { href: A.programURL(m.p.id) }, short(m.p)), ` (#${m.from[1]} → #${m.to[1]})`]).flat(), '.'] : null,
      moves.length ? [B('Biggest fallers: '), ...moves.slice(-3).reverse().map((m, i) => [i ? ', ' : '', h('a', { href: A.programURL(m.p.id) }, short(m.p)), ` (#${m.from[1]} → #${m.to[1]})`]).flat(), '. A single year\'s rank is noisy; look at the trend.'] : null,
    ].filter(Boolean));
  }
})();
