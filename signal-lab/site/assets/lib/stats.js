/*
 * stats.js - the few statistics the lab needs, written out in full.
 *
 * Failure this prevents: a result computed by a formula nobody can read.
 * Every test here is exact where the sample is small enough to enumerate.
 * Works as a classic browser script (window.Lab.stats) and as a Node module.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.Lab = root.Lab || {};
    root.Lab.stats = api;
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var Z95 = 1.959963984540054;

  function isNum(x) { return typeof x === 'number' && isFinite(x); }
  function nums(xs) { return (xs || []).filter(isNum); }

  function sum(xs) {
    var s = 0;
    for (var i = 0; i < xs.length; i++) s += xs[i];
    return s;
  }

  /** Arithmetic mean of the finite numbers in xs, or null when there are none. */
  function mean(xs) {
    var v = nums(xs);
    return v.length ? sum(v) / v.length : null;
  }

  /** Sample standard deviation (n - 1), or null for fewer than two numbers. */
  function sd(xs) {
    var v = nums(xs);
    if (v.length < 2) return null;
    var m = sum(v) / v.length, ss = 0;
    for (var i = 0; i < v.length; i++) ss += (v[i] - m) * (v[i] - m);
    return Math.sqrt(ss / (v.length - 1));
  }

  /** Wilson score interval for k successes in n trials. */
  function wilson(k, n, z) {
    z = isNum(z) ? z : Z95;
    if (!(n > 0)) return { p: null, lo: null, hi: null, k: k, n: n };
    var p = k / n, z2 = z * z;
    var denom = 1 + z2 / n;
    var centre = (p + z2 / (2 * n)) / denom;
    var half = (z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n))) / denom;
    return { p: p, lo: Math.max(0, centre - half), hi: Math.min(1, centre + half), k: k, n: n };
  }

  // ---- binomial -----------------------------------------------------------

  var LF = [0];
  function logFactorial(n) {
    for (var i = LF.length; i <= n; i++) LF[i] = LF[i - 1] + Math.log(i);
    return LF[n];
  }

  /** n choose k. Exact for n up to 50 (the result stays below 2^53). */
  function choose(n, k) {
    if (k < 0 || k > n) return 0;
    k = Math.min(k, n - k);
    var c = 1;
    for (var i = 0; i < k; i++) c = c * (n - i) / (i + 1);
    return Math.round(c);
  }

  function exactHalf(n) { return n <= 50; }

  function binomPmf(k, n, p) {
    if (p === undefined) p = 0.5;
    if (k < 0 || k > n || Math.floor(k) !== k) return 0;
    if (p === 0) return k === 0 ? 1 : 0;
    if (p === 1) return k === n ? 1 : 0;
    if (p === 0.5 && exactHalf(n)) return choose(n, k) / Math.pow(2, n);
    return Math.exp(logFactorial(n) - logFactorial(k) - logFactorial(n - k) +
      k * Math.log(p) + (n - k) * Math.log(1 - p));
  }

  /** P(X >= k) for X ~ Binomial(n, p). Exact rational arithmetic when p is 0.5 and n <= 50. */
  function binomTail(k, n, p) {
    if (p === undefined) p = 0.5;
    if (k <= 0) return 1;
    if (k > n) return 0;
    var i, s = 0;
    if (p === 0.5 && exactHalf(n)) {
      for (i = k; i <= n; i++) s += choose(n, i);
      return s / Math.pow(2, n);
    }
    for (i = k; i <= n; i++) s += binomPmf(i, n, p);
    return Math.min(1, s);
  }

  /** P(X <= k). */
  function binomCdf(k, n, p) {
    if (p === undefined) p = 0.5;
    if (k < 0) return 0;
    if (k >= n) return 1;
    var i, s = 0;
    if (p === 0.5 && exactHalf(n)) {
      for (i = 0; i <= k; i++) s += choose(n, i);
      return s / Math.pow(2, n);
    }
    for (i = 0; i <= k; i++) s += binomPmf(i, n, p);
    return Math.min(1, s);
  }

  /**
   * Exact binomial test of k successes in n trials against p (default 0.5).
   * Two-sided p sums every outcome no more likely than the one observed,
   * the same rule R's binom.test uses.
   */
  function binomTest(k, n, p) {
    if (p === undefined) p = 0.5;
    if (!(n > 0)) return { k: k, n: n, p0: p, p_two: null, p_greater: null, p_less: null };
    var d = binomPmf(k, n, p), relErr = 1 + 1e-7, total = 0;
    for (var i = 0; i <= n; i++) {
      var pi = binomPmf(i, n, p);
      if (pi <= d * relErr) total += pi;
    }
    return {
      k: k, n: n, p0: p,
      p_two: Math.min(1, total),
      p_greater: binomTail(k, n, p),
      p_less: binomCdf(k, n, p)
    };
  }

  // ---- seeded generator for the Monte Carlo fallbacks ----------------------

  function mulberry(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- paired sign-flip ----------------------------------------------------

  function halfSums(xs) {
    var m = xs.length, size = 1 << m, out = new Float64Array(size);
    for (var mask = 0; mask < size; mask++) {
      var s = 0;
      for (var i = 0; i < m; i++) s += (mask & (1 << i)) ? -xs[i] : xs[i];
      out[mask] = s;
    }
    return out;
  }

  /**
   * Exact paired sign-flip test on a list of differences.
   * Every one of the 2^n sign patterns is enumerated for n up to 20.
   * direction: 'higher' (the default) or 'lower', for the one-sided p.
   * Above 20 differences it falls back to 200,000 seeded random patterns
   * and says so with exact: false.
   */
  function signFlip(diffs, direction) {
    var d = nums(diffs), n = d.length;
    var dir = direction === 'lower' ? 'lower' : 'higher';
    var pos = 0, neg = 0, zero = 0, i;
    for (i = 0; i < n; i++) { if (d[i] > 0) pos++; else if (d[i] < 0) neg++; else zero++; }
    var base = { n: n, direction: dir, positive: pos, negative: neg, zero: zero };
    if (n === 0) {
      return Object.assign(base, { sum: 0, mean: null, p_two: null, p_one: null, patterns: 0, exact: true });
    }
    var obs = sum(d), absObs = Math.abs(obs);
    var scale = 0;
    for (i = 0; i < n; i++) scale += Math.abs(d[i]);
    var tol = 1e-9 * (scale + 1);
    var cTwo = 0, cHi = 0, cLo = 0, total = 0;
    if (n <= 20) {
      var a = n >> 1;
      var lo = halfSums(d.slice(0, a)), hi = halfSums(d.slice(a));
      for (var x = 0; x < lo.length; x++) {
        var lx = lo[x];
        for (var y = 0; y < hi.length; y++) {
          var s = lx + hi[y];
          if (Math.abs(s) >= absObs - tol) cTwo++;
          if (s >= obs - tol) cHi++;
          if (s <= obs + tol) cLo++;
        }
      }
      total = lo.length * hi.length;
      return Object.assign(base, {
        sum: obs, mean: obs / n, p_two: cTwo / total,
        p_one: (dir === 'higher' ? cHi : cLo) / total, patterns: total, exact: true
      });
    }
    var rnd = mulberry(20261122), draws = 200000;
    for (var r = 0; r < draws; r++) {
      var t = 0;
      for (i = 0; i < n; i++) t += rnd() < 0.5 ? -d[i] : d[i];
      if (Math.abs(t) >= absObs - tol) cTwo++;
      if (t >= obs - tol) cHi++;
      if (t <= obs + tol) cLo++;
    }
    return Object.assign(base, {
      sum: obs, mean: obs / n,
      p_two: (cTwo + 1) / (draws + 1),
      p_one: ((dir === 'higher' ? cHi : cLo) + 1) / (draws + 1),
      patterns: draws, exact: false
    });
  }

  // ---- two-group permutation test ------------------------------------------

  /**
   * Difference in means (a minus b) with a two-sided permutation p.
   * Exact when the number of ways to split the pooled values is at most
   * opts.exactLimit (200,000 by default); otherwise seeded random splits.
   */
  function permutationTest(a, b, opts) {
    opts = opts || {};
    var A = nums(a), B = nums(b), na = A.length, nb = B.length, n = na + nb;
    if (!na || !nb) return { diff: null, mean_a: mean(A), mean_b: mean(B), p_two: null, exact: true, iterations: 0 };
    var all = A.concat(B), total = sum(all);
    var obs = sum(A) / na - sum(B) / nb, absObs = Math.abs(obs);
    var scale = 0;
    for (var i = 0; i < n; i++) scale += Math.abs(all[i]);
    var tol = 1e-9 * (scale + 1);
    var limit = opts.exactLimit || 200000;
    var count = 0, iterations = 0;
    var ways = n <= 50 ? choose(n, na) : Infinity;
    if (ways <= limit) {
      var walk = function (start, left, s) {
        if (left === 0) {
          iterations++;
          var diff = s / na - (total - s) / nb;
          if (Math.abs(diff) >= absObs - tol) count++;
          return;
        }
        for (var j = start; j <= n - left; j++) walk(j + 1, left - 1, s + all[j]);
      };
      walk(0, na, 0);
      return { diff: obs, mean_a: sum(A) / na, mean_b: sum(B) / nb, p_two: count / iterations, exact: true, iterations: iterations };
    }
    var rnd = opts.random || mulberry(opts.seed || 20261122);
    iterations = opts.iterations || 20000;
    var pool = all.slice();
    for (var it = 0; it < iterations; it++) {
      for (var k = pool.length - 1; k > 0; k--) {
        var m = Math.floor(rnd() * (k + 1)), tmp = pool[k];
        pool[k] = pool[m]; pool[m] = tmp;
      }
      var sa = 0;
      for (var q = 0; q < na; q++) sa += pool[q];
      if (Math.abs(sa / na - (total - sa) / nb) >= absObs - tol) count++;
    }
    return { diff: obs, mean_a: sum(A) / na, mean_b: sum(B) / nb, p_two: (count + 1) / (iterations + 1), exact: false, iterations: iterations };
  }

  // ---- calibration and correlation ------------------------------------------

  /** Mean of (p - outcome)^2 over resolved predictions; outcome true counts as 1. Null when none. */
  function brier(preds) {
    var xs = [];
    (preds || []).forEach(function (q) {
      if (q && isNum(q.p) && (q.outcome === true || q.outcome === false)) {
        var o = q.outcome ? 1 : 0;
        xs.push((q.p - o) * (q.p - o));
      }
    });
    return xs.length ? sum(xs) / xs.length : null;
  }

  /** Pearson correlation of paired values; null for fewer than two pairs or zero spread. */
  function pearson(xs, ys) {
    var px = [], py = [];
    for (var i = 0; i < Math.min((xs || []).length, (ys || []).length); i++) {
      if (isNum(xs[i]) && isNum(ys[i])) { px.push(xs[i]); py.push(ys[i]); }
    }
    var n = px.length;
    if (n < 2) return null;
    var mx = sum(px) / n, my = sum(py) / n, sxy = 0, sxx = 0, syy = 0;
    for (var j = 0; j < n; j++) {
      sxy += (px[j] - mx) * (py[j] - my);
      sxx += (px[j] - mx) * (px[j] - mx);
      syy += (py[j] - my) * (py[j] - my);
    }
    if (sxx === 0 || syy === 0) return null;
    return sxy / Math.sqrt(sxx * syy);
  }

  return {
    Z95: Z95,
    isNum: isNum,
    sum: sum,
    mean: mean,
    sd: sd,
    wilson: wilson,
    choose: choose,
    binomPmf: binomPmf,
    binomTail: binomTail,
    binomCdf: binomCdf,
    binomTest: binomTest,
    signFlip: signFlip,
    permutationTest: permutationTest,
    brier: brier,
    pearson: pearson
  };
}));
