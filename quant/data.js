/*
 * Quantitative Research roadmap data.
 * Task format: [trackId, text, [resourceKeys]]
 * Plans: 30d (day by day), 2m (8 weeks), 6m (26 weeks in 6 phases).
 */
(function () {
  const tracks = [
    { id: 'prob', name: 'Probability & Brainteasers', short: 'Probability' },
    { id: 'stats', name: 'Statistics & Econometrics', short: 'Statistics' },
    { id: 'math', name: 'Linear Algebra & Optimisation', short: 'Lin. algebra' },
    { id: 'sto', name: 'Stochastic Calculus & Derivatives', short: 'Stochastic' },
    { id: 'ml', name: 'Machine Learning for Finance', short: 'ML' },
    { id: 'cpp', name: 'C++', short: 'C++' },
    { id: 'py', name: 'Python & Research Projects', short: 'Research' },
    { id: 'mkt', name: 'Markets & Microstructure', short: 'Markets' },
    { id: 'intv', name: 'Interview Drills', short: 'Interview' },
  ];

  // kind: free | book | paid
  const resources = {
    blitz: { title: 'Blitzstein & Hwang, Introduction to Probability (free PDF + Stat 110 lectures)', url: 'http://probabilitybook.net', kind: 'free', track: 'prob' },
    green: { title: 'Zhou, A Practical Guide to Quantitative Finance Interviews ("Green Book")', kind: 'book', track: 'prob' },
    heard: { title: 'Crack, Heard on the Street', kind: 'book', track: 'prob' },
    fifty: { title: 'Mosteller, Fifty Challenging Problems in Probability', kind: 'book', track: 'prob' },
    brainstellar: { title: 'Brainstellar puzzles', url: 'https://brainstellar.com', kind: 'free', track: 'prob' },
    quantguide: { title: 'QuantGuide question bank', url: 'https://www.quantguide.io', kind: 'free', track: 'intv' },
    openquant: { title: 'OpenQuant interview questions', url: 'https://openquant.co', kind: 'free', track: 'intv' },
    jsp: { title: 'Jane Street monthly puzzles', url: 'https://www.janestreet.com/puzzles/', kind: 'free', track: 'prob' },
    speed: { title: 'Speed arithmetic drill on this site (saves every session)', url: 'arithmetic.html', kind: 'free', track: 'intv', local: true },
    eighty: { title: '80 in 8 simulator on this site (negative marking, saved attempts)', url: 'eighty.html', kind: 'free', track: 'intv', local: true },
    zetamac: { title: 'Zetamac arithmetic drill', url: 'https://arithmetic.zetamac.com', kind: 'free', track: 'intv' },
    joshiq: { title: 'Joshi, Denson & Downes, Quant Job Interview Questions and Answers', kind: 'book', track: 'intv' },

    islp: { title: 'James et al., An Introduction to Statistical Learning (free, Python edition)', url: 'https://www.statlearning.com', kind: 'free', track: 'stats' },
    esl: { title: 'Hastie, Tibshirani & Friedman, Elements of Statistical Learning (free)', url: 'https://hastie.su.domains/ElemStatLearn/', kind: 'free', track: 'ml' },
    tsay: { title: 'Tsay, Analysis of Financial Time Series', kind: 'book', track: 'stats' },

    mit1806: { title: 'MIT 18.06 Linear Algebra (Strang)', url: 'https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/', kind: 'free', track: 'math' },
    boyd: { title: 'Boyd & Vandenberghe, Convex Optimization (free)', url: 'https://web.stanford.edu/~boyd/cvxbook/', kind: 'free', track: 'math' },

    mit18s096: { title: 'MIT 18.S096 Topics in Mathematics with Applications in Finance', url: 'https://ocw.mit.edu/courses/18-s096-topics-in-mathematics-with-applications-in-finance-fall-2013/', kind: 'free', track: 'sto' },
    shreve1: { title: 'Shreve, Stochastic Calculus for Finance I (binomial model)', kind: 'book', track: 'sto' },
    shreve2: { title: 'Shreve, Stochastic Calculus for Finance II (continuous time)', kind: 'book', track: 'sto' },
    hull: { title: 'Hull, Options, Futures, and Other Derivatives', kind: 'book', track: 'sto' },
    natenberg: { title: 'Natenberg, Option Volatility and Pricing', kind: 'book', track: 'sto' },

    lopez: { title: 'López de Prado, Advances in Financial Machine Learning', kind: 'book', track: 'ml' },
    kgOptVol: { title: 'Kaggle: Optiver Realized Volatility Prediction', url: 'https://www.kaggle.com/competitions/optiver-realized-volatility-prediction', kind: 'free', track: 'ml' },
    kgOptClose: { title: 'Kaggle: Optiver Trading at the Close', url: 'https://www.kaggle.com/competitions/optiver-trading-at-the-close', kind: 'free', track: 'ml' },
    kgJane: { title: 'Kaggle: Jane Street Real-Time Market Data Forecasting', url: 'https://www.kaggle.com/competitions/jane-street-real-time-market-data-forecasting', kind: 'free', track: 'ml' },

    learncpp: { title: 'learncpp.com (free, chapter by chapter)', url: 'https://www.learncpp.com', kind: 'free', track: 'cpp' },
    cppref: { title: 'cppreference.com', url: 'https://en.cppreference.com/w/', kind: 'free', track: 'cpp' },
    tour: { title: 'Stroustrup, A Tour of C++ (3rd ed.)', kind: 'book', track: 'cpp' },
    meyers: { title: 'Meyers, Effective Modern C++', kind: 'book', track: 'cpp' },
    joshicpp: { title: 'Joshi, C++ Design Patterns and Derivatives Pricing', kind: 'book', track: 'cpp' },
    coreguide: { title: 'C++ Core Guidelines', url: 'https://isocpp.github.io/CppCoreGuidelines/CppCoreGuidelines', kind: 'free', track: 'cpp' },
    cppcon: { title: 'CppCon "Back to Basics" talks (YouTube)', url: 'https://www.youtube.com/@CppCon', kind: 'free', track: 'cpp' },
    godbolt: { title: 'Compiler Explorer', url: 'https://godbolt.org', kind: 'free', track: 'cpp' },
    cmake: { title: 'CMake tutorial', url: 'https://cmake.org/cmake/help/latest/guide/tutorial/index.html', kind: 'free', track: 'cpp' },
    gtest: { title: 'GoogleTest primer', url: 'https://google.github.io/googletest/primer.html', kind: 'free', track: 'cpp' },
    pybind: { title: 'pybind11 docs (call C++ from Python)', url: 'https://pybind11.readthedocs.io/en/stable/', kind: 'free', track: 'cpp' },
    qnetcpp: { title: 'QuantNet C++ Programming for Financial Engineering (optional, paid)', url: 'https://quantnet.com/cpp/', kind: 'paid', track: 'cpp' },

    ff: { title: 'Kenneth French Data Library (free factor & portfolio returns)', url: 'https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/data_library.html', kind: 'free', track: 'py' },
    arxiv: { title: 'arXiv q-fin (recent quant finance papers)', url: 'https://arxiv.org/archive/q-fin', kind: 'free', track: 'py' },

    harris: { title: 'Harris, Trading and Exchanges', kind: 'book', track: 'mkt' },
    bouchaud: { title: 'Bouchaud et al., Trades, Quotes and Prices', kind: 'book', track: 'mkt' },
    avst: { title: 'Avellaneda & Stoikov, High-frequency trading in a limit order book (paper)', url: 'https://www.math.nyu.edu/~avellane/HighFrequencyTrading.pdf', kind: 'free', track: 'mkt' },
    almgren: { title: 'Almgren & Chriss, Optimal Execution of Portfolio Transactions (paper)', kind: 'book', track: 'mkt' },
  };

  // Short labels shown on task chips
  const shorts = {
    blitz: 'Blitzstein & Hwang', green: 'Green Book', heard: 'Heard on the Street', fifty: 'Fifty Challenging Problems',
    brainstellar: 'Brainstellar', quantguide: 'QuantGuide', openquant: 'OpenQuant', jsp: 'Jane Street puzzles', zetamac: 'Zetamac', speed: 'Speed arithmetic', eighty: '80 in 8',
    joshiq: 'Quant Job Interview Q&A', islp: 'ISLP', esl: 'ESL', tsay: 'Tsay', mit1806: 'MIT 18.06', boyd: 'Boyd (Convex Opt.)',
    mit18s096: 'MIT 18.S096', shreve1: 'Shreve I', shreve2: 'Shreve II', hull: 'Hull', natenberg: 'Natenberg',
    lopez: 'López de Prado', kgOptVol: 'Kaggle: Optiver Volatility', kgOptClose: 'Kaggle: Optiver Close', kgJane: 'Kaggle: Jane Street',
    learncpp: 'learncpp.com', cppref: 'cppreference', tour: 'A Tour of C++', meyers: 'Effective Modern C++', joshicpp: 'Joshi C++ Patterns',
    coreguide: 'Core Guidelines', cppcon: 'CppCon', godbolt: 'Compiler Explorer', cmake: 'CMake tutorial', gtest: 'GoogleTest',
    pybind: 'pybind11', qnetcpp: 'QuantNet C++', ff: 'French Data Library', arxiv: 'arXiv q-fin', harris: 'Harris',
    bouchaud: 'Bouchaud et al.', avst: 'Avellaneda–Stoikov', almgren: 'Almgren–Chriss',
  };
  Object.entries(shorts).forEach(([k, v]) => { if (resources[k]) resources[k].short = v; });

  const routine = [
    ['intv', '10 minutes of mental arithmetic. Every session is saved, so aim to raise your weekly average.', ['speed']],
    ['intv', 'Once a week: one full 80 in 8 attempt, then review every wrong or skipped question.', ['eighty']],
    ['prob', '2 probability puzzles before looking at any hint. Write the answer as a number, not just an idea.', ['brainstellar', 'quantguide']],
    ['intv', '1 problem from your DSA plan, solved in Python, then once a week re-solved in C++.', []],
    ['cpp', '30+ minutes of C++. Typing code matters more than reading about it.', ['learncpp']],
  ];

  /* ---------------- 30-day plan (day by day, ~4 h/day) ---------------- */
  const d30 = [
    { title: 'Baseline and setup', phase: 0, tasks: [
      ['intv', 'Take 3 speed-arithmetic runs at Standard, 2 min, and one 80 in 8 attempt. These are your baselines.', ['speed', 'eighty']],
      ['prob', 'Do 10 Green Book chapter 2 brainteasers untimed. Note which ones you could not start.', ['green']],
      ['cpp', 'Install a C++20 toolchain (clang++ or g++), CMake and an editor. Build and run hello-world from the terminal.', ['learncpp', 'cmake']],
      ['py', 'Create a public "quant-research" GitHub repo with a Python env (numpy, pandas, scipy, statsmodels, scikit-learn, matplotlib).', []],
    ] },
    { title: 'Counting and combinatorics', phase: 0, tasks: [
      ['prob', 'Blitzstein ch. 1 (naive probability, counting, story proofs) and Stat 110 lectures 1–2.', ['blitz']],
      ['prob', 'Solve 10 combinatorics questions (Green Book 4.1–4.2): cards, committees, balls in boxes.', ['green']],
      ['cpp', 'learncpp ch. 1–4: types, variables, functions, headers. Write 5 small functions you know from Python.', ['learncpp']],
    ] },
    { title: 'Conditional probability and Bayes', phase: 0, tasks: [
      ['prob', 'Blitzstein ch. 2: conditioning, Bayes, independence. Re-derive the Monty Hall and false-positive test answers.', ['blitz']],
      ['prob', 'Solve 8 conditional-probability interview questions, timed at 5 minutes each.', ['quantguide', 'green']],
      ['cpp', 'learncpp ch. 5–8: operators, control flow, loops. Write a Monte Carlo estimate of π with a plain loop.', ['learncpp']],
    ] },
    { title: 'Random variables and expectation', phase: 0, tasks: [
      ['prob', 'Blitzstein ch. 3–4: PMFs, linearity of expectation, indicator random variables.', ['blitz']],
      ['prob', 'Solve: expected tosses to get HH vs HT, the coupon collector, expected number of fixed points of a permutation.', ['green']],
      ['cpp', 'learncpp ch. 12: references, pointers, const. Explain to yourself why `const T&` is the default for passing objects.', ['learncpp']],
    ] },
    { title: 'Common distributions', phase: 0, tasks: [
      ['prob', 'Binomial, geometric, Poisson, uniform, normal, exponential: mean, variance and when each appears. Memorylessness.', ['blitz']],
      ['prob', 'Solve 6 problems on Poisson processes and exponential waiting times (e.g., expected wait for the next bus).', ['green']],
      ['cpp', 'learncpp ch. 16–17: std::vector, std::array, std::string, range-for. Port a Python rolling-mean function to C++.', ['learncpp']],
    ] },
    { title: 'Joint distributions and conditional expectation', phase: 0, tasks: [
      ['prob', 'Covariance, correlation, the law of total expectation and the law of total variance (Blitzstein ch. 7, 9).', ['blitz']],
      ['prob', 'Solve: break a stick into three pieces (probability of a triangle), E[max of n uniforms], order statistics.', ['green', 'fifty']],
      ['cpp', 'learncpp ch. 13–14: structs, classes, constructors, member functions.', ['learncpp']],
    ] },
    { title: 'Week 1 review and timed set', phase: 0, tasks: [
      ['intv', '60-minute timed probability set (15 questions). Redo every miss tomorrow morning without notes.', ['quantguide', 'openquant']],
      ['cpp', 'Build a `RunningStats` class (Welford mean and variance) with assert-based tests. Compare it with numpy on 10⁶ values.', ['learncpp']],
      ['intv', 'Write a 1-page formula sheet: distributions, expectation tricks, variance identities.', []],
    ] },

    { title: 'Markov chains and martingales', phase: 1, tasks: [
      ['prob', "Gambler's ruin, expected hitting times by first-step analysis, and the optional stopping theorem as an intuition.", ['blitz', 'green']],
      ['prob', 'Solve: expected rolls until two sixes in a row, a random walk hitting ±a, the drunk man on a cliff.', ['green']],
      ['cpp', 'STL containers: std::map, std::unordered_map, std::set, std::deque. Re-solve 2 hash-map LeetCode problems in C++.', ['cppref']],
    ] },
    { title: 'Limit theorems and estimation', phase: 1, tasks: [
      ['stats', 'LLN, CLT, MLE, bias vs variance, consistency, confidence intervals. Derive the MLE for normal and Poisson.', ['blitz', 'islp']],
      ['stats', 'Simulate the CLT in Python for exponential samples, and show how fast the skew disappears.', []],
      ['cpp', 'STL algorithms and lambdas: sort, accumulate, transform, lower_bound, and a custom comparator.', ['cppref']],
    ] },
    { title: 'Linear algebra for quants', phase: 1, tasks: [
      ['math', 'Eigendecomposition, PSD matrices, SVD, PCA. Watch 18.06 lectures on SVD and positive definiteness.', ['mit1806']],
      ['py', 'Run PCA on the 49 industry portfolio returns from the French library. How much variance does PC1 (the market) explain?', ['ff']],
      ['intv', 'Answer out loud: why must a covariance matrix be PSD? What does a negative eigenvalue in an estimated matrix mean?', []],
    ] },
    { title: 'Linear regression in depth', phase: 1, tasks: [
      ['stats', 'OLS derivation, Gauss–Markov assumptions, R² vs adjusted R², multicollinearity, ridge and lasso (ISLP ch. 3, 6).', ['islp']],
      ['py', 'Regress industry returns on the Fama–French 3 factors with statsmodels. Interpret alpha, betas and t-stats.', ['ff']],
      ['intv', 'Practise: "You regress y on x1 and x2, which are 0.95 correlated. What happens to the coefficients and the standard errors?"', []],
    ] },
    { title: 'Hypothesis testing and multiple testing', phase: 1, tasks: [
      ['stats', 't-tests, p-values, power, Type I and II errors, Bonferroni, false discovery rate, data snooping in backtests.', ['islp']],
      ['py', 'Generate 1,000 random "strategies" with zero true alpha. How many look significant at p < 0.05? Apply an FDR correction.', []],
      ['cpp', 'Function templates and class templates: write a templated `mean<T>` and a fixed-size `Matrix<T>`.', ['learncpp']],
    ] },
    { title: 'Time series basics', phase: 1, tasks: [
      ['stats', 'Stationarity, autocorrelation, AR/MA/ARMA, the GARCH(1,1) intuition, cointegration (Engle–Granger).', ['tsay']],
      ['py', 'Find a cointegrated pair from a set of related assets with statsmodels `coint`, and plot the spread and its half-life.', []],
      ['intv', 'Explain in 60 seconds why regressing one random walk on another gives a spurious R².', []],
    ] },
    { title: 'Week 2 review and memory model', phase: 1, tasks: [
      ['intv', 'Interview set: 20 stats and regression questions, answered out loud and recorded. Re-record the 5 weakest.', ['joshiq', 'openquant']],
      ['cpp', 'Stack vs heap, new and delete, RAII, std::unique_ptr and std::shared_ptr. Rewrite a raw-pointer class with RAII.', ['learncpp', 'coreguide']],
      ['intv', 'Retake speed arithmetic and the 80 in 8, and compare with Day 1 in the history charts.', ['speed', 'eighty']],
    ] },

    { title: 'Options and no-arbitrage', phase: 2, tasks: [
      ['sto', 'Payoffs, put–call parity, no-arbitrage bounds, forwards vs futures (Hull ch. 10–11).', ['hull']],
      ['prob', 'Solve 6 arbitrage and option-pricing brainteasers (Green Book ch. 6).', ['green']],
      ['mkt', 'Learn the vocabulary: bid, ask, spread, market vs limit orders, implied volatility, the Greeks at a glance.', ['natenberg']],
    ] },
    { title: 'Binomial model and risk-neutral pricing', phase: 2, tasks: [
      ['sto', 'Shreve I ch. 1–2: one-period replication, risk-neutral probabilities, multi-period trees.', ['shreve1']],
      ['cpp', 'Implement a CRR binomial tree pricer for European and American options in C++. Check it converges to Black–Scholes.', ['joshicpp']],
    ] },
    { title: 'Brownian motion and Itô', phase: 2, tasks: [
      ['sto', "Brownian motion properties, quadratic variation, Itô's lemma (18.S096 lectures, or Shreve II ch. 3–4).", ['mit18s096', 'shreve2']],
      ['sto', 'By hand: solve the GBM SDE, compute E[W_t²], E[e^{σW_t}] and E[W_t W_s], and apply Itô to W_t³.', []],
      ['cpp', 'Generate normals with <random> (std::mt19937_64 + std::normal_distribution) and simulate GBM paths.', ['cppref']],
    ] },
    { title: 'Black–Scholes and the Greeks', phase: 2, tasks: [
      ['sto', 'Black–Scholes PDE via delta hedging, the closed-form price, delta, gamma, vega, theta, and the intuition for each.', ['hull']],
      ['cpp', 'Implement BS price + Greeks in C++ (use std::erfc for N(x)). Unit-test against scipy prices to 1e-8.', ['gtest']],
      ['intv', 'Answer: what happens to a call price as volatility → ∞? Why is gamma highest at the money near expiry?', []],
    ] },
    { title: 'Monte Carlo in C++ vs Python', phase: 2, tasks: [
      ['cpp', 'C++ Monte Carlo pricer for a European call with antithetic variates. Report price, standard error and runtime (std::chrono).', ['joshicpp']],
      ['py', 'Write the same pricer in vectorised numpy. Compare speed, then write down when C++ wins and when numpy is enough.', []],
      ['sto', 'Price an Asian or barrier option by Monte Carlo (path-dependent, no closed form).', []],
    ] },
    { title: 'ML for quant research', phase: 2, tasks: [
      ['ml', 'Bias–variance, regularisation, trees and gradient boosting, feature importance (ISLP ch. 8).', ['islp']],
      ['ml', 'Why ordinary k-fold leaks in finance: purged and embargoed CV (López de Prado ch. 7).', ['lopez']],
      ['py', 'Gradient boosting on lagged-return features with walk-forward validation. Report out-of-sample IC, not accuracy.', []],
    ] },
    { title: 'Week 3 review and C++ packaging', phase: 2, tasks: [
      ['intv', '90-minute mixed mock: 6 probability, 4 statistics and 3 options questions.', ['quantguide', 'joshiq']],
      ['cpp', 'Package the pricers as a CMake project with GoogleTest. Push to GitHub with a README showing results.', ['cmake', 'gtest']],
    ] },

    { title: 'Research project: hypothesis', phase: 3, tasks: [
      ['py', 'Pick one: cross-sectional momentum on the French data, or pairs trading. Write the hypothesis, universe, signal and metrics before coding.', ['ff']],
      ['py', 'Define the evaluation: Sharpe, max drawdown, turnover, cost assumptions, train/test split dates.', ['lopez']],
    ] },
    { title: 'Research project: backtest', phase: 3, tasks: [
      ['py', 'Implement a vectorised backtest with no look-ahead (signals use data up to t−1). Add transaction costs.', []],
      ['py', 'Plot cumulative returns, rolling Sharpe and drawdowns. Sanity-check against a buy-and-hold benchmark.', []],
    ] },
    { title: 'Research project: robustness and write-up', phase: 3, tasks: [
      ['py', 'Out-of-sample test, parameter sensitivity heatmap, and a sub-period analysis. Be honest about multiple testing.', []],
      ['py', 'Write a 1-page research note (question, method, result, caveats) and add it to the repo README.', []],
    ] },
    { title: 'C++ performance', phase: 3, tasks: [
      ['cpp', 'Move semantics, the rule of 0/3/5, `reserve`, pass-by-reference, cache-friendly struct-of-arrays layouts.', ['meyers', 'cppcon']],
      ['cpp', 'Profile your Monte Carlo pricer: compile with -O2/-O3, compare runtimes, inspect a hot loop on Compiler Explorer.', ['godbolt']],
      ['cpp', 'Optional: expose the BS pricer to Python with pybind11 and call it from a notebook.', ['pybind']],
    ] },
    { title: 'Market microstructure', phase: 3, tasks: [
      ['mkt', 'Limit order books, the spread as compensation for adverse selection, market making vs taking, inventory risk.', ['harris']],
      ['cpp', 'Build a simple limit order book in C++: price levels in std::map, a FIFO queue per level, add, cancel, match.', ['cppref']],
    ] },
    { title: 'Market-making and estimation games', phase: 3, tasks: [
      ['intv', 'Practise Fermi estimates, making two-sided markets on unknown quantities, and updating quotes when you are traded against.', ['heard']],
      ['prob', 'Expected-value betting and the Kelly criterion. Solve 5 "would you take this bet?" questions.', ['green']],
    ] },
    { title: 'C++ interview questions', phase: 3, tasks: [
      ['cpp', 'Answer out loud: virtual functions and vtables, virtual destructors, const correctness, rule of 3/5/0, smart-pointer trade-offs.', ['meyers']],
      ['cpp', 'Answer: templates vs virtual dispatch, undefined behaviour examples, std::vector growth, iterator invalidation.', ['cppref']],
      ['py', 'Solve 2 LeetCode Mediums in C++ under 25 minutes each.', []],
    ] },
    { title: 'Full mock interview day', phase: 3, tasks: [
      ['intv', '45 minutes of probability and brainteasers with a friend, or out loud with a timer.', ['quantguide']],
      ['intv', '45 minutes of stats and ML: explain your research project, then defend it against "isn\'t this overfit?"', []],
      ['intv', '45-minute coding round: one Medium in Python, one in C++, narrated.', []],
    ] },
    { title: 'Retrospective and next steps', phase: 3, tasks: [
      ['intv', 'Retake speed arithmetic, the 80 in 8 and the Day 1 brainteasers. Compare with your baselines.', ['speed', 'eighty']],
      ['intv', 'Add two resume bullets (the research project and the C++ pricing library), each with a number in it.', []],
      ['intv', 'List your 3 weakest tracks and continue from the matching weeks of the 2-month plan.', []],
    ] },
  ];

  /* ---------------- 2-month plan (8 weeks, ~20 h/week) ---------------- */
  const m2 = [
    { title: 'Probability I + C++ setup', phase: 0, tasks: [
      ['prob', 'Blitzstein ch. 1–4: counting, conditional probability, Bayes, random variables, expectation.', ['blitz']],
      ['prob', '40 Green Book problems (ch. 2 and 4), timed, with every miss logged.', ['green']],
      ['cpp', 'Toolchain + learncpp ch. 0–8 (basics, functions, control flow). Port 5 small Python scripts to C++.', ['learncpp']],
      ['intv', 'Start the DSA plan in parallel (one problem a day) and record speed-arithmetic and 80 in 8 baselines.', ['speed', 'eighty']],
      ['py', 'Set up the quant-research repo and notebook environment.', []],
    ] },
    { title: 'Probability II + C++ classes and memory', phase: 0, tasks: [
      ['prob', 'Blitzstein ch. 5–9: continuous distributions, joint distributions, covariance, conditional expectation.', ['blitz']],
      ['prob', "Markov chains, martingales and gambler's ruin. Solve 10 first-step-analysis questions.", ['green', 'fifty']],
      ['cpp', 'learncpp ch. 12–15: references, pointers, classes, RAII.', ['learncpp']],
      ['cpp', 'Project: a `RunningStats` class plus a CSV reader that computes return statistics for a price file.', []],
      ['intv', 'Timed set: 20 probability questions in 90 minutes.', ['quantguide']],
    ] },
    { title: 'Statistics, regression, linear algebra + STL', phase: 1, tasks: [
      ['stats', 'Estimation, MLE, CLT, hypothesis testing, multiple testing (ISLP ch. 2–3, 13).', ['islp']],
      ['stats', 'OLS in depth: derivation, assumptions, diagnostics, ridge and lasso (ISLP ch. 6).', ['islp']],
      ['math', 'Eigenvalues, SVD, PCA and PSD matrices; 18.06 lectures 21–29 as needed.', ['mit1806']],
      ['py', 'Fama–French factor regressions and PCA on industry returns, written up in a notebook.', ['ff']],
      ['cpp', 'STL containers and algorithms, lambdas, iterators. Re-solve 5 DSA problems in C++.', ['cppref']],
    ] },
    { title: 'Time series + modern C++', phase: 1, tasks: [
      ['stats', 'Stationarity, ARMA, GARCH, cointegration, and a Kalman filter for a time-varying hedge ratio.', ['tsay']],
      ['py', 'Pairs-trading notebook: find cointegrated pairs, estimate half-life, build a z-score signal.', []],
      ['cpp', 'Templates, smart pointers, move semantics, the rule of 0/3/5 (A Tour of C++ ch. 1–7).', ['tour']],
      ['intv', 'Record answers to 20 stats interview questions and re-record the weakest 5.', ['joshiq']],
    ] },
    { title: 'Derivatives and stochastic calculus + C++ pricing', phase: 2, tasks: [
      ['sto', 'No-arbitrage, put–call parity, the binomial model, risk-neutral pricing (Shreve I ch. 1–3, Hull ch. 10–13).', ['shreve1', 'hull']],
      ['sto', "Brownian motion, Itô's lemma, GBM, the Black–Scholes PDE, the Greeks (18.S096 or Shreve II ch. 3–5).", ['mit18s096', 'shreve2']],
      ['cpp', 'Pricing library: binomial tree, Black–Scholes + Greeks, Monte Carlo with antithetics (Joshi ch. 1–4 design).', ['joshicpp']],
      ['cpp', 'CMake + GoogleTest. Every pricer is tested against a Python reference.', ['cmake', 'gtest']],
      ['prob', 'Green Book ch. 5–6 (stochastic processes, finance) problems.', ['green']],
    ] },
    { title: 'Machine learning for finance', phase: 2, tasks: [
      ['ml', 'Trees, boosting, regularisation, feature importance (ISLP ch. 8, ESL ch. 10 skim).', ['islp', 'esl']],
      ['ml', 'Leakage, purged and embargoed CV, backtest overfitting, the deflated Sharpe ratio (López de Prado ch. 7–8, 11–14).', ['lopez']],
      ['py', 'Study the winning write-ups of a Kaggle market competition and reproduce a simple baseline.', ['kgOptVol']],
      ['cpp', 'Generic programming: templated payoff classes, std::function vs virtual, compile-time polymorphism.', ['joshicpp']],
    ] },
    { title: 'Research project + microstructure + C++ systems', phase: 3, tasks: [
      ['py', 'End-to-end research project (momentum, pairs or volatility forecasting): hypothesis, backtest with costs, robustness, 2-page note.', ['ff', 'lopez']],
      ['mkt', 'Order books, adverse selection, market making and inventory risk (Harris selected chapters, Avellaneda–Stoikov paper).', ['harris', 'avst']],
      ['cpp', 'Limit order book in C++ with add, cancel and match, plus a benchmark of 10⁶ random orders.', ['cppref']],
      ['cpp', 'Performance: profiling, -O3, cache-friendly layouts, reserve, avoiding copies. Optional pybind11 bridge.', ['godbolt', 'pybind']],
    ] },
    { title: 'Interview season', phase: 3, tasks: [
      ['intv', '3 full mock interviews: probability, stats and ML, coding in C++ and Python, plus a project deep-dive.', ['quantguide', 'openquant']],
      ['cpp', 'C++ interview prep: vtables, virtual destructors, smart pointers, UB, iterator invalidation, STL complexity.', ['meyers', 'cppref']],
      ['intv', 'Market-making games, Fermi estimates, betting and Kelly. Practise with a partner.', ['heard']],
      ['intv', 'Resume with quantified project bullets; a 2-minute and a 10-minute project pitch; behavioural stories.', []],
      ['intv', 'Retake the Week 1 timed set, speed arithmetic and the 80 in 8, and compare with your baselines.', ['speed', 'eighty']],
    ] },
  ];

  /* ---------------- 6-month plan (26 weeks, ~15 h/week) ---------------- */
  const m6 = [
    // Month 1 — Foundations
    { title: 'Probability: counting and conditioning', phase: 0, tasks: [
      ['prob', 'Blitzstein ch. 1–2 with exercises. Stat 110 lectures 1–6.', ['blitz']],
      ['cpp', 'Toolchain, learncpp ch. 0–4.', ['learncpp']],
      ['math', 'Calculus refresh: Taylor series, multivariable chain rule, Lagrange multipliers.', []],
      ['intv', 'Speed-arithmetic and 80 in 8 baselines; the daily routine begins. Start the DSA 45-day plan in parallel.', ['speed', 'eighty']],
    ] },
    { title: 'Probability: random variables', phase: 0, tasks: [
      ['prob', 'Blitzstein ch. 3–5 with exercises: discrete and continuous random variables, expectation, indicators.', ['blitz']],
      ['prob', '25 Green Book problems (ch. 2, 4).', ['green']],
      ['cpp', 'learncpp ch. 5–10: control flow, type conversion, scope.', ['learncpp']],
    ] },
    { title: 'Probability: joint distributions and limits', phase: 0, tasks: [
      ['prob', 'Blitzstein ch. 6–7, 10: moments, joint distributions, covariance, inequalities, LLN and CLT.', ['blitz']],
      ['math', 'Linear algebra: 18.06 lectures 1–14 (spaces, projections, least squares).', ['mit1806']],
      ['cpp', 'learncpp ch. 11–13: function overloading, references and pointers, structs.', ['learncpp']],
    ] },
    { title: 'Probability: conditional expectation and Markov chains', phase: 0, tasks: [
      ['prob', 'Blitzstein ch. 9, 11: conditional expectation, Markov chains, first-step analysis.', ['blitz']],
      ['math', '18.06 lectures 15–29: determinants, eigenvalues, SVD, positive definiteness.', ['mit1806']],
      ['cpp', 'learncpp ch. 14–15: classes, constructors, RAII. Mini-project: a RunningStats class with tests.', ['learncpp']],
      ['intv', 'Month 1 checkpoint: 30-question timed probability set.', ['quantguide']],
    ] },
    // Month 2 — Statistics + C++ core
    { title: 'Statistical inference', phase: 1, tasks: [
      ['stats', 'MLE, method of moments, sufficiency, bias, variance, MSE, confidence intervals, bootstrap.', ['islp']],
      ['cpp', 'learncpp ch. 16–17: std::vector, std::array, iterators.', ['learncpp']],
      ['py', 'Bootstrap a Sharpe-ratio confidence interval for a real return series.', ['ff']],
    ] },
    { title: 'Regression and regularisation', phase: 1, tasks: [
      ['stats', 'OLS geometry, Gauss–Markov, heteroskedasticity and robust standard errors, ridge and lasso (ISLP ch. 3, 6).', ['islp']],
      ['py', 'Fama–French 3- and 5-factor regressions. Rolling betas.', ['ff']],
      ['cpp', 'STL: map, unordered_map, set, deque, priority_queue. Re-solve 5 DSA problems in C++.', ['cppref']],
    ] },
    { title: 'Hypothesis testing and multiple testing', phase: 1, tasks: [
      ['stats', 'Tests, power, multiple-testing corrections, the factor-zoo problem, p-hacking in backtests.', ['islp']],
      ['py', 'Simulation: 1,000 zero-alpha strategies vs significance thresholds, before and after correction.', []],
      ['cpp', 'Algorithms and lambdas; templates (A Tour of C++ ch. 6–8).', ['tour']],
    ] },
    { title: 'Time series', phase: 1, tasks: [
      ['stats', 'ARMA, unit roots, GARCH, cointegration, VAR (Tsay ch. 2–3, 8 selected).', ['tsay']],
      ['py', 'Fit GARCH(1,1) to index returns and evaluate the volatility forecasts.', []],
      ['cpp', 'Memory: heap vs stack, smart pointers, move semantics, rule of 0/3/5 (Effective Modern C++ items 18–25).', ['meyers']],
      ['intv', 'Month 2 checkpoint: 20 recorded stats answers and a timed probability set.', ['joshiq']],
    ] },
    // Month 3 — Stochastic calculus & derivatives + C++ pricing
    { title: 'No-arbitrage and the binomial model', phase: 2, tasks: [
      ['sto', 'Shreve I ch. 1–3: replication, risk-neutral measure, American options.', ['shreve1']],
      ['sto', 'Hull ch. 10–13: options markets, parity, bounds, trees.', ['hull']],
      ['cpp', 'Binomial tree pricer (European and American) with tests.', ['joshicpp', 'gtest']],
    ] },
    { title: 'Brownian motion and Itô calculus', phase: 2, tasks: [
      ['sto', "Shreve II ch. 3–4: Brownian motion, quadratic variation, Itô integral, Itô's lemma.", ['shreve2']],
      ['sto', '18.S096 lectures on stochastic processes and Itô calculus.', ['mit18s096']],
      ['cpp', 'GBM path simulation with <random>, plus a statistics check against theory.', ['cppref']],
    ] },
    { title: 'Black–Scholes and risk-neutral pricing', phase: 2, tasks: [
      ['sto', 'Shreve II ch. 4–5: BS PDE, Girsanov, risk-neutral pricing, the martingale representation intuition.', ['shreve2']],
      ['sto', 'Greeks and hedging; implied volatility and the smile (Hull ch. 19–20, Natenberg selected).', ['hull', 'natenberg']],
      ['cpp', 'BS price + Greeks + implied volatility (Newton–Raphson with a bisection fallback).', ['joshicpp']],
    ] },
    { title: 'Monte Carlo and numerical methods', phase: 2, tasks: [
      ['sto', 'Monte Carlo for path-dependent options; variance reduction (antithetic, control variates).', []],
      ['cpp', 'Monte Carlo engine designed with Joshi patterns (payoff classes, a random-number interface) + CMake + GoogleTest.', ['joshicpp', 'cmake', 'gtest']],
      ['py', 'Benchmark the C++ engine against numpy, then expose it to Python with pybind11.', ['pybind']],
    ] },
    { title: 'Volatility and checkpoint', phase: 2, tasks: [
      ['sto', 'Local vs stochastic volatility (Heston intuition), variance swaps, the term structure of volatility.', ['natenberg']],
      ['prob', 'Green Book ch. 5–6 complete.', ['green']],
      ['intv', 'Month 3 checkpoint: mock interview on options, Itô and probability.', ['joshiq']],
    ] },
    // Month 4 — ML & research methods
    { title: 'Statistical learning core', phase: 3, tasks: [
      ['ml', 'ISLP ch. 4–5, 8: classification, resampling, trees, boosting.', ['islp']],
      ['ml', 'ESL ch. 3, 7, 10 selected: shrinkage, model assessment, boosting theory.', ['esl']],
      ['cpp', 'Generic programming: templates vs virtual dispatch, std::function, concepts (C++20) basics.', ['tour']],
    ] },
    { title: 'Financial ML methodology', phase: 3, tasks: [
      ['ml', 'López de Prado ch. 2–7: bars, labelling, sample weights, purged CV.', ['lopez']],
      ['ml', 'Backtest overfitting, the deflated Sharpe ratio, combinatorial purged CV (ch. 11–14).', ['lopez']],
      ['py', 'Build reusable utilities: walk-forward split, purged k-fold, performance metrics.', []],
    ] },
    { title: 'Factor models and portfolio construction', phase: 3, tasks: [
      ['math', 'Mean-variance optimisation, constraints, convexity (Boyd ch. 4 selected).', ['boyd']],
      ['stats', 'Covariance estimation: sample vs Ledoit–Wolf shrinkage vs factor models; risk attribution.', []],
      ['py', 'Build a long-short factor portfolio with a risk model and compare in-sample vs out-of-sample.', ['ff']],
    ] },
    { title: 'Kaggle market competition', phase: 3, tasks: [
      ['ml', 'Work through a past market competition end to end: EDA, baseline, a better model, and a write-up of what generalised.', ['kgOptVol', 'kgOptClose', 'kgJane']],
      ['cpp', 'Re-implement your fastest feature computation in C++ and call it from Python.', ['pybind']],
      ['intv', 'Month 4 checkpoint: present the Kaggle work in 10 minutes to a friend.', []],
    ] },
    // Month 5 — Markets, microstructure & systems
    { title: 'Market microstructure', phase: 4, tasks: [
      ['mkt', 'Harris: order types, market makers, informed traders, liquidity, transaction costs.', ['harris']],
      ['mkt', 'Bouchaud et al.: the order-book stylised facts, the square-root impact law.', ['bouchaud']],
      ['cpp', 'Limit order book: add, cancel and match with FIFO priority, plus tests.', ['cppref']],
    ] },
    { title: 'Market making and execution', phase: 4, tasks: [
      ['mkt', 'Avellaneda–Stoikov market making: reservation price, optimal spread, inventory.', ['avst']],
      ['mkt', 'Almgren–Chriss optimal execution: the trade-off between impact and risk.', ['almgren']],
      ['py', 'Simulate an Avellaneda–Stoikov market maker and plot PnL vs inventory penalty.', []],
    ] },
    { title: 'C++ performance', phase: 4, tasks: [
      ['cpp', 'Cache lines, data layout, branch prediction, allocation costs. Benchmark the order book at 10⁶ to 10⁷ orders.', ['godbolt', 'cppcon']],
      ['cpp', 'Effective Modern C++: move semantics, perfect forwarding, lambdas, smart pointers (remaining items).', ['meyers']],
      ['intv', 'Practise explaining one optimisation with a before/after number.', []],
    ] },
    { title: 'Concurrency basics', phase: 4, tasks: [
      ['cpp', 'std::thread, mutexes, condition variables, std::atomic, false sharing; a lock-based producer-consumer queue.', ['cppref', 'cppcon']],
      ['cpp', 'Parallelise the Monte Carlo engine across threads with independent RNG streams. Measure the speed-up.', []],
    ] },
    { title: 'Paper replication', phase: 4, tasks: [
      ['py', 'Pick a recent q-fin paper with public data. Replicate the main table, then extend it with one new idea.', ['arxiv', 'ff']],
      ['py', 'Write a 3–4 page research note with figures. This is your flagship interview project.', []],
      ['intv', 'Month 5 checkpoint: present the replication and take hard questions about it.', []],
    ] },
    // Month 6 — Interview season
    { title: 'Probability and brainteaser intensive', phase: 5, tasks: [
      ['prob', '100 mixed probability and brainteaser questions over the week, timed. Track your accuracy by topic.', ['quantguide', 'brainstellar', 'heard']],
      ['prob', 'Solve and write up one Jane Street puzzle.', ['jsp']],
      ['intv', 'Mental math: aim for 70+ net on the 80 in 8 and a clear rise over your Month 1 speed-arithmetic baseline.', ['speed', 'eighty']],
    ] },
    { title: 'Stats, ML and research deep-dive', phase: 5, tasks: [
      ['intv', '40 stats and ML interview questions, answered out loud and recorded.', ['joshiq', 'openquant']],
      ['intv', 'Prepare 2-, 10- and 30-minute versions of the paper replication and the C++ library.', []],
      ['intv', 'Mock: a research interviewer tries to break your project (overfitting, leakage, costs, capacity).', []],
    ] },
    { title: 'C++ and coding interviews', phase: 5, tasks: [
      ['cpp', 'C++ question bank: vtables, object layout, smart pointers, UB, templates, STL complexity, move semantics, threading.', ['meyers', 'cppref']],
      ['py', '15 LeetCode Mediums and Hards, alternating between C++ and Python, under time limits.', []],
      ['intv', 'Mock: a 60-minute coding round in C++ with narration.', []],
    ] },
    { title: 'Final mocks and applications', phase: 5, tasks: [
      ['intv', '3 full mock superdays (probability, statistics, coding, market-making game, behavioural).', ['quantguide']],
      ['intv', 'Research each target firm: its style (stat arb, options, HFT, systematic macro) and the interview format.', []],
      ['intv', 'Final resume, GitHub READMEs and project notes. Then apply and keep a weekly maintenance routine.', []],
    ] },
  ];

  const plans = [
    {
      id: '30d', name: '30-day Sprint', unit: 'Day', count: 30, hours: '≈4 h/day',
      blurb: 'Use this when interviews are close. It covers every interview topic once, starts C++, and ends with a portfolio project and a full mock day.',
      phases: ['Week 1 · Probability + C++ basics', 'Week 2 · Statistics, linear algebra, time series', 'Week 3 · Derivatives, Itô, ML + C++ pricers', 'Days 22–30 · Project, microstructure, mocks'],
      items: d30,
    },
    {
      id: '2m', name: '2-month Core', unit: 'Week', count: 8, hours: '≈20 h/week',
      blurb: 'The balanced plan: a solid base in every track, a tested C++ pricing library and order book, and one end-to-end research project.',
      phases: ['Weeks 1–2 · Probability + C++ fundamentals', 'Weeks 3–4 · Statistics, time series + modern C++', 'Weeks 5–6 · Derivatives, ML + C++ pricing', 'Weeks 7–8 · Project, microstructure, interviews'],
      items: m2,
    },
    {
      id: '6m', name: '6-month Deep', unit: 'Week', count: 26, hours: '≈15 h/week',
      blurb: 'Full depth for QR roles: textbook-level probability, statistics and stochastic calculus, production-grade C++, financial ML and a paper replication.',
      phases: ['Month 1 · Foundations', 'Month 2 · Statistics + core C++', 'Month 3 · Stochastic calculus + C++ pricing', 'Month 4 · ML & research methods', 'Month 5 · Markets, microstructure & C++ systems', 'Month 6 · Interview season'],
      items: m6,
    },
  ];

  window.QR = { tracks, resources, routine, plans };
})();
