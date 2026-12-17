/* Question generator for the 80 in 8 simulator. Every answer is built first and the question derived from it,
   so answers are exact. Four options: the right one plus three plausible slips (same last digit, decimal point
   moved, off by one unit, common fraction mistakes). Works in the browser (window.EightyQ) and in Node (module.exports). */
(function (root) {
  'use strict';

  const rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  const fmt = (x) => String(r6(x));
  const dps = (x) => { const s = fmt(x); const i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; };

  const TYPES = {
    add: { name: 'Addition', weight: 10 },
    sub: { name: 'Subtraction', weight: 10 },
    mul: { name: 'Multiplication', weight: 14 },
    div: { name: 'Division', weight: 10 },
    dec: { name: 'Decimals', weight: 18 },
    frac: { name: 'Fractions', weight: 14 },
    pct: { name: 'Percentages', weight: 8 },
    miss: { name: 'Missing number', weight: 16 },
  };

  /* ---- answers & options ---- */
  function numOptions(v, extra, decimalSlips) {
    const d = dps(v), u = Math.pow(10, -d);
    const ok = (x) => isFinite(x) && r6(x) !== r6(v) && (v <= 0 || x > 0) && dps(x) <= Math.max(d, 1) + 1;
    const close = [v + 10 * u, v - 10 * u, v + 20 * u, v - 20 * u, v + 100 * u, v - 100 * u].concat(extra || []);
    if (decimalSlips) close.push(v * 10, v / 10);
    const near = [v + u, v - u, v + 2 * u, v - 2 * u, v + 5 * u, v - 5 * u];
    const s = fmt(v).replace('.', '');
    if (s.length >= 2 && s[s.length - 1] !== s[s.length - 2]) {
      const sw = fmt(v).split(''); let a = sw.length - 1, b = a - 1; if (sw[b] === '.') b--;
      [sw[a], sw[b]] = [sw[b], sw[a]]; close.push(+sw.join(''));
    }
    const chosen = [], seen = new Set([fmt(v)]);
    const take = (pool, k) => { shuffle(pool.filter(ok)).forEach((x) => { if (k > 0 && !seen.has(fmt(x))) { seen.add(fmt(x)); chosen.push(r6(x)); k--; } }); };
    take(close, 2); take(near, 1); take(close.concat(near), 3 - chosen.length);
    for (let k = 3; chosen.length < 3; k++) take([v + k * u, v + 3 * k * u], 3 - chosen.length);
    return [r6(v)].concat(chosen).sort((a, b) => a - b).map(fmt);
  }

  const fracStr = (n, d) => (d === 1 ? String(n) : `${n}/${d}`);
  const red = (n, d) => { const g = gcd(n, d); return [n / g, d / g]; };
  function fracOptions(ans, wrongs) {
    const key = (f) => r6(f[0] / f[1]);
    const seen = new Set([key(ans)]), out = [];
    const extra = [[ans[0] + 1, ans[1]], [ans[0] - 1, ans[1]], [ans[0], ans[1] + 1], [ans[0] + ans[1], ans[1]], [ans[0] * 2, ans[1] + 1]];
    shuffle(wrongs.slice()).concat(shuffle(extra)).forEach((f) => {
      if (out.length >= 3 || f[0] <= 0 || f[1] <= 0) return;
      const g = red(f[0], f[1]);
      if (seen.has(key(g))) return;
      seen.add(key(g)); out.push(g);
    });
    return [ans].concat(out).sort((a, b) => a[0] / a[1] - b[0] / b[1]).map((f) => fracStr(f[0], f[1]));
  }

  const Q = (type, text, v, extra, decimalSlips) => ({ type, text, answer: fmt(v), options: numOptions(v, extra, decimalSlips) });

  /* ---- generators ---- */
  const G = {
    add() {
      const big = Math.random() < 0.35;
      const a = big ? rand(1000, 4999) : rand(100, 999), b = big ? rand(100, 999) : rand(12, 999);
      return Q('add', `${a} + ${b}`, a + b);
    },
    sub() {
      const big = Math.random() < 0.35;
      const a = big ? rand(1000, 4999) : rand(200, 999), b = big ? rand(100, 999) : rand(12, a - 20);
      return Q('sub', `${a} − ${b}`, a - b);
    },
    mul() {
      let a, b;
      if (Math.random() < 0.5) { a = rand(13, 99); b = rand(3, 9); } else { a = rand(11, 59); b = rand(11, 29); }
      if (a % 10 === 0) a++;
      return Q('mul', `${a} × ${b}`, a * b, [a * b + a, a * b - a, a * b + b, a * b - b]);
    },
    div() {
      let d, q;
      if (Math.random() < 0.6) { d = rand(3, 12); q = rand(12, 99); } else { d = rand(13, 25); q = rand(4, 40); }
      return Q('div', `${d * q} ÷ ${d}`, q, [q + 10, q - 10]);
    },
    dec() {
      const k = pick(['add', 'sub', 'mul', 'mul', 'scale', 'div', 'div']);
      if (k === 'add' || k === 'sub') {
        let a = rand(101, 999) / 10, b = rand(101, 999) / 100;
        if (k === 'sub') return Q('dec', `${fmt(a)} − ${fmt(b)}`, a - b, [a - b + 1, a - b - 1]);
        return Q('dec', `${fmt(a)} + ${fmt(b)}`, a + b, [a + b + 1, a + b - 1]);
      }
      if (k === 'mul') {
        const a = rand(11, 99) / 10, b = pick([0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.75, 0.8, 1.2, 1.25, 1.5, 2.5]);
        return Q('dec', `${fmt(a)} × ${fmt(b)}`, a * b, [], true);
      }
      if (k === 'scale') {
        const a = rand(1, 19) * 5 / 100, n = rand(2, 50) * 20;
        return Q('dec', `${fmt(a)} × ${n}`, a * n, [], true);
      }
      const d = pick([0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.8, 1.2, 1.5, 2.5, 0.05]);
      const q = Math.random() < 0.6 ? rand(6, 48) : rand(11, 99) / 10;
      return Q('dec', `${fmt(d * q)} ÷ ${fmt(d)}`, q, [], true);
    },
    frac() {
      const k = pick(['of', 'of', 'add', 'sub', 'mul', 'conv']);
      if (k === 'of') {
        const d = pick([3, 4, 5, 6, 8, 9, 12, 16]); let n;
        do n = rand(1, d - 1); while (gcd(n, d) !== 1);
        const N = d * rand(4, 40);
        return Q('frac', `${n}/${d} of ${N}`, (n * N) / d, [(n * N) / d + n, N / d, ((n + 1) * N) / d]);
      }
      if (k === 'conv') {
        const d = pick([4, 5, 8, 16, 20, 25, 40]); let n;
        do n = rand(1, d - 1); while (gcd(n, d) !== 1);
        return Q('frac', `${n}/${d} as a decimal`, n / d, [], true);
      }
      const D = [2, 3, 4, 5, 6, 8, 9, 10, 12];
      let a, b, c, d, ans, wrongs, text;
      for (;;) {
        b = pick(D); d = pick(D); a = rand(1, b * 2 - 1); c = rand(1, d * 2 - 1);
        if (gcd(a, b) !== 1 || gcd(c, d) !== 1 || (b === 1 && d === 1)) continue;
        if (k === 'add') { ans = red(a * d + c * b, b * d); wrongs = [[a + c, b + d], [a * d + c * b, b + d]]; text = `${a}/${b} + ${c}/${d}`; }
        else if (k === 'sub') {
          if (a * d <= c * b) continue;
          ans = red(a * d - c * b, b * d); wrongs = [[Math.abs(a - c) || 1, Math.abs(b - d) || 1], [a * d - c * b, b + d]]; text = `${a}/${b} − ${c}/${d}`;
        } else { ans = red(a * c, b * d); wrongs = [[a * d, b * c], [a + c, b + d]]; text = `${a}/${b} × ${c}/${d}`; }
        if (ans[1] > 1 && ans[1] <= 72) break;
      }
      return { type: 'frac', text, answer: fracStr(ans[0], ans[1]), options: fracOptions(ans, wrongs) };
    },
    pct() {
      const p = pick([5, 10, 15, 20, 25, 30, 35, 40, 45, 60, 75, 80, 120, 150, 12.5, 2.5, 7.5, 0.5]);
      const N = p % 1 || p === 0.5 ? rand(3, 125) * 8 : pick([rand(12, 99) * 10, rand(20, 999), rand(2, 40) * 20]);
      return Q('pct', `${fmt(p)}% of ${N}`, (p * N) / 100, [(p * N) / 10, (p * N) / 1000], false);
    },
    miss() {
      const k = pick(['add', 'sub', 'mulDec', 'mulDec', 'divUp', 'divDown']);
      if (k === 'add') { const x = rand(24, 899), b = rand(12, 499); return Q('miss', `? + ${b} = ${x + b}`, x); }
      if (k === 'sub') { const x = rand(24, 499), a = x + rand(12, 499); return Q('miss', `${a} − ? = ${a - x}`, x); }
      if (k === 'mulDec') {
        const a = rand(12, 99), x = rand(11, 99) / 10;
        return Q('miss', `${a} × ? = ${fmt(a * x)}`, x, [], true);
      }
      if (k === 'divUp') {
        const d = rand(4, 16), q = rand(10, 40) + pick([0, 0.5, 0.25, 0.75]);
        return Q('miss', `? ÷ ${d} = ${fmt(q)}`, d * q, [d * q + d, d * q - d], false);
      }
      const d = rand(3, 15), q = rand(6, 40);
      return Q('miss', `${d * q} ÷ ? = ${q}`, d, [d + 1, d - 1, d * 2]);
    },
  };

  function make(type) { return G[type](); }

  // n questions; types: array of TYPES keys. Weighted mix, no exact repeats.
  function build(n, types) {
    const ts = (types && types.length ? types : Object.keys(TYPES)).filter((t) => TYPES[t]);
    const total = ts.reduce((s, t) => s + TYPES[t].weight, 0);
    const out = [], seen = new Set();
    let guard = 0;
    while (out.length < n && guard++ < n * 50) {
      let r = Math.random() * total, t = ts[0];
      for (const k of ts) { r -= TYPES[k].weight; if (r < 0) { t = k; break; } }
      const q = make(t);
      if (seen.has(q.text)) continue;
      seen.add(q.text); out.push(q);
    }
    return out;
  }

  const api = { TYPES, make, build, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.EightyQ = api;
})(this);
