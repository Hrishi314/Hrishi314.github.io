/* The MFE_Program_Ranking workbook's formulas, in JavaScript. Every function mirrors a sheet; the comments name the
   Excel columns so the two can be checked against each other. Inputs are plain objects, so the page can change any
   assumption and recompute. Personal inputs (admit chances, scholarships, own funds, profile fit) come from the
   private plan and default to "not available" on the public site. Works in the browser (window.ApplyCalc) and Node. */
(function (root) {
  'use strict';
  const isNum = (v) => typeof v === 'number' && isFinite(v);

  // INR per unit -> USD per unit (Assumptions_Sources column B)
  const usdPer = (fx, cur) => (fx[cur] && fx.USD ? fx[cur] / fx.USD : null);
  const livingFor = (living, city) => living.find((l) => l.city === city) || null;

  function tier(mid, t) {
    if (!isNum(mid)) return null;
    return mid >= t.safe ? 'Safe' : mid >= t.target ? 'Target' : mid >= t.reach ? 'Reach' : 'Ambitious';
  }

  /* Ranked_Programs: cost of each program, in USD and INR, and the loan needed. */
  function ranked(row, a, personal) {
    const k = usdPer(a.fx, row.cur);
    const L = livingFor(a.living, row.city);
    const R = isNum(row.tuition) && k ? row.tuition * k : null;                         // tuition USD
    const T = L ? L.month : null;                                                      // living / month (local)
    const U = T != null && k ? T * row.months * k : null;                              // living total USD
    const V = isNum(R) && isNum(U) ? R + U : null;                                     // total cost USD
    const AA = isNum(row.fee) && k ? row.fee * k : null;                               // application fee USD
    const AB = isNum(R) ? R * a.fx.USD : null, AC = isNum(U) ? U * a.fx.USD : null;
    const AD = isNum(V) ? V * a.fx.USD : null;                                         // total cost INR
    const out = { R, T, U, V, AA, AB, AC, AD, AH: 0, AI: AD, AJ: AD, chance: null, tier: null };
    if (personal) {
      const ch = personal.chance || [];
      if (isNum(ch[0]) && isNum(ch[1])) { out.chance = (ch[0] + ch[1]) / 2; out.tier = tier(out.chance, a.tiers); }
      const sc = personal.scholarship || [];
      const AG = isNum(sc[0]) && isNum(sc[1]) && k ? ((sc[0] + sc[1]) / 2) * k : 0;     // expected scholarship USD
      out.AG = AG; out.AH = AG * a.fx.USD;
    }
    out.AI = isNum(AD) ? Math.max(0, AD - out.AH) : null;                              // net cost after scholarship
    out.AJ = isNum(out.AI) ? Math.max(0, out.AI - (a.ownFunds || 0)) : null;           // loan needed
    return out;
  }

  /* Funding_Loan: simple interest through the course and grace period, then an EMI. */
  function loan(principal, months, p) {
    if (!isNum(principal)) return null;
    const J = principal * p.rate * (months + p.grace) / 12;
    const K = principal + J;
    const i = p.rate / 12, n = p.years * 12;
    const L = K === 0 ? 0 : (i === 0 ? K / n : K * i / (1 - Math.pow(1 + i, -n)));
    return { I: principal, J, K, L, M: L * n };
  }

  /* ROI_Ranking: years to repay tuition + study living (with interest) from after-tax surplus. */
  function roi(row, a, p, adjust) {
    const lStudy = livingFor(a.living, row.studyCity), lWork = livingFor(a.living, row.workCity);
    const kS = lStudy ? usdPer(a.fx, lStudy.cur) : null, kW = lWork ? usdPer(a.fx, lWork.cur) : null;
    const M = row.tuition + row.months * lStudy.month * kS + (adjust || 0);            // total cost (+ private adjustment)
    const N = (M - row.intern) * (1 + p.rate * (row.months + p.grace) / 12) - row.bonus * (1 - p.bonusTax); // owed at start
    let fed = 0;
    if (row.country === 'USA') {
      const taxable = row.base - p.stdDeduction;
      p.brackets.forEach(([lo, add]) => { if (taxable > lo) fed += (taxable - lo) * add; });
      fed /= row.base;
    }
    const O = row.stateTax + fed;                                                      // tax rate on salary
    const P = 12 * (1 + p.buffer) * lWork.month * kW;                                  // living + buffer per year
    const S = [], Lft = [N];
    for (let y = 1; y <= 12; y++) {
      const payroll = row.country === 'USA' && y > 3 ? p.payroll : 0;
      S.push(row.base * Math.pow(1 + p.raise, y - 1) * (1 - O - payroll) - P * Math.pow(1 + p.inflation, y - 1));
    }
    for (let y = 1; y <= 12; y++) Lft.push(Math.max(0, Lft[y - 1] * (1 + p.rate) - S[y - 1] * (1 + p.rate / 2)));
    let years;
    if (Lft[12] > 0) years = 'over 12';
    else {
      const k = Lft.slice(1).filter((x) => x > 0).length;
      years = k + Lft[k] / (S[k] - (p.rate / 2) * Lft[k]);
    }
    return { M, N, O, P, Q: S[0], R: years, S: isNum(years) ? 1 / years : 0, surplus: S, loanLeft: Lft };
  }

  // Excel NPER for a loan: periods to pay pv with payment pmt (>0) at rate r per period
  function nper(r, pmt, pv) {
    if (r === 0) return pv / pmt;
    const x = 1 - (pv * r) / pmt;
    if (x <= 0) return NaN;
    return -Math.log(x) / Math.log(1 + r);
  }

  /* Master_Top10 / Scoring_All_Programs: net out of pocket, payback and the weighted score. */
  function master(row, mp, personal) {
    const M = (row.fee || 0) + (row.scoreCost || 0);                                   // application cost
    const T = row.living * row.months;
    const V = row.tuition + T + (row.setup || 0) + M;                                  // cost of attendance
    const Y = (row.funding || 0) * (1 - (row.fundingTax || 0));
    const AA = V - Y - (row.intern || 0);                                              // net out of pocket USD
    return Object.assign({ M, T, V, Y, AA }, scoreFrom({ net: AA, months: row.months, living: row.living, salary: row.salary, country: row.country,
      empGrad: row.empGrad, emp3: row.emp3, emp6: row.emp6 }, mp, personal));
  }

  function scoreFrom(r, mp, personal) {
    const AB = r.net * mp.inr / 1e5;                                                   // ₹ lakh
    const AF = r.empGrad * mp.eGrad + r.emp3 * mp.e3 + r.emp6 * mp.e6;                 // employment net score
    const AH = Math.min(100, r.salary / mp.salaryBench * 100);                         // salary score
    const AI = Math.round((0.6 * AF + 0.4 * AH) / 10 * 10) / 10;                       // employment & exposure /10
    const AK = Math.max(0, r.net) * mp.inr;                                            // loan principal ₹
    const AL = AK * (1 + mp.rate * (r.months + mp.grace) / 12);                        // owed when repayment starts
    const take = r.country === 'USA' ? mp.takeUS : mp.takeCA;
    const AM = Math.max(1, (r.salary * take - r.living * 12) * mp.share / 12 * mp.inr); // monthly repayment budget ₹
    let AN = AL === 0 ? 0 : nper(mp.rate / 12, AM, AL) / 12;
    if (!isNum(AN)) AN = 99;                                                           // IFERROR(...,99)
    const pay = Math.max(0, 100 - AN / mp.paybackZero * 100);
    const usa = r.country === 'USA' ? mp.usaScore : mp.caScore;
    const pub = AF * mp.wEmp + AH * mp.wSalary + pay * mp.wPayback + usa * mp.wUSA;
    const out = { AB, AF, AH, AI, AK, AL, AM, AN, pay, usa, publicScore: pub / (mp.wEmp + mp.wSalary + mp.wPayback + mp.wUSA), AO: null };
    if (personal && isNum(personal.chance) && isNum(personal.fit)) {
      out.AO = pub + personal.chance * mp.wChance + personal.fit * 10 * mp.wFit;       // weighted score /100
      out.tier = personal.chance >= 55 ? 'Safe' : personal.chance >= 25 ? 'Target' : personal.chance >= 10 ? 'Reach' : 'Ambitious';
    }
    return out;
  }

  /* Canada_Funded_Shortlist: totals over the program length (yearly figures × months / 12). */
  function canada(row, inrPerCad) {
    const L = (row.tuition + row.living) * row.months / 12;
    const M = (row.stipend || 0) * row.months / 12;
    const N = L - M;
    return { L, M, N, O: N * inrPerCad / 1e5 };
  }

  const api = { usdPer, tier, ranked, loan, roi, nper, master, scoreFrom, canada, livingFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ApplyCalc = api;
})(this);
