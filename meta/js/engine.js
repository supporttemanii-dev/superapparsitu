/*
 * ARsitu Meta: meta-analysis engine (no dependencies; runs in the browser and in Node for the tests).
 *   effect sizes   binary (OR, RR, RD, Peto OR), continuous (MD, SMD as Hedges g), generic (estimate + SE or CI, HR),
 *                  proportions (logit, Freeman-Tukey, raw), correlations (Fisher z), single means
 *   pooling        fixed effect (inverse variance, Mantel-Haenszel), random effects (DL, REML, ML, PM, HE),
 *                  Hartung-Knapp-Sidik-Jonkman, Q, I2, H2, tau2 with Q-profile CI, prediction interval
 *   more           subgroups with a test for subgroup differences, mixed-effects meta-regression,
 *                  Egger and Begg tests, trim-and-fill, leave-one-out, cumulative, Baujat,
 *                  bivariate meta-analysis of diagnostic accuracy with SROC, frequentist network meta-analysis
 * Copyright (c) 2026 Anom Harjana & Rita Primayuni (ARsitu).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MetaEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var ME = {};

  // ================================================================== distributions
  var LG = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  function lgamma(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
    x -= 1; var a = LG[0], t = x + 7.5;
    for (var i = 1; i < 9; i++) a += LG[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  // regularized lower incomplete gamma P(a, x)
  function pgamma(a, x) {
    if (x <= 0) return 0;
    if (x < a + 1) {
      var ap = a, sum = 1 / a, del = sum;
      for (var n = 0; n < 1000; n++) { ap += 1; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-16) break; }
      return sum * Math.exp(-x + a * Math.log(x) - lgamma(a));
    }
    return 1 - qgammaUpper(a, x);
  }
  function qgammaUpper(a, x) { // regularized upper incomplete gamma Q(a, x) by continued fraction (x >= a + 1)
    if (x < a + 1) return 1 - pgamma(a, x);
    var b = x + 1 - a, c = 1 / 1e-300, d = 1 / b, h = d;
    for (var i = 1; i < 1000; i++) {
      var an = -i * (i - a); b += 2;
      d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
      c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; var del = d * c; h *= del; if (Math.abs(del - 1) < 1e-16) break;
    }
    return Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
  }
  function betacf(a, b, x) {
    var qab = a + b, qap = a + 1, qam = a - 1, c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < 1e-300) d = 1e-300; d = 1 / d; var h = d;
    for (var m = 1; m < 3000; m++) {
      var m2 = 2 * m, aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + aa / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d;
      var del = d * c; h *= del; if (Math.abs(del - 1) < 1e-16) break;
    }
    return h;
  }
  function pbeta(x, a, b) { // regularized incomplete beta I_x(a, b)
    if (x <= 0) return 0; if (x >= 1) return 1;
    var bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
  }
  function normTail(z) { if (z < 0) return 1 - normTail(-z); if (z === 0) return 0.5; return 0.5 * qgammaUpper(0.5, z * z / 2); } // P(Z > z)
  function pnorm(z) {
    if (!isFinite(z)) return z > 0 ? 1 : 0;
    return z < 0 ? normTail(-z) : 1 - normTail(z);
  }
  function dnorm(z) { return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI); }
  function qnorm(p) {
    if (p <= 0) return -Infinity; if (p >= 1) return Infinity;
    var a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    var b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    var c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    var d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    var q, r, x;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else if (p > 1 - 0.02425) { q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else { q = p - 0.5; r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    for (var i = 0; i < 2; i++) { var e = pnorm(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2); x = x - u / (1 + x * u / 2); }
    return x;
  }
  function ptTail(t, df) { if (!isFinite(df) || df > 1e7) return normTail(t); if (t < 0) return 1 - ptTail(-t, df); return 0.5 * pbeta(df / (df + t * t), df / 2, 0.5); } // P(T > t)
  function pt(t, df) { return t > 0 ? 1 - ptTail(t, df) : ptTail(-t, df); }
  function pchisq(x, df) { return x <= 0 ? 0 : pgamma(df / 2, x / 2); }
  function pchisqUpper(x, df) { return x <= 0 ? 1 : (x / 2 < df / 2 + 1 ? 1 - pgamma(df / 2, x / 2) : qgammaUpper(df / 2, x / 2)); }
  function pf(x, d1, d2) { return x <= 0 ? 0 : pbeta(d1 * x / (d1 * x + d2), d1 / 2, d2 / 2); }
  function invert(cdf, p, lo, hi) { // monotone increasing cdf
    for (var i = 0; i < 200 && cdf(hi) < p; i++) hi *= 2;
    for (i = 0; i < 200 && cdf(lo) > p; i++) lo = lo < 0 ? lo * 2 : lo / 2 - 1;
    for (i = 0; i < 300; i++) { var m = (lo + hi) / 2; if (cdf(m) < p) lo = m; else hi = m; if (hi - lo < 1e-13 * Math.max(1, Math.abs(m))) break; }
    return (lo + hi) / 2;
  }
  function qt(p, df) { if (!isFinite(df) || df > 1e7) return qnorm(p); return invert(function (t) { return pt(t, df); }, p, -50, 50); }
  function qchisq(p, df) { return invert(function (x) { return pchisq(x, df); }, p, 0, Math.max(10, df * 3)); }
  ME.dist = { lgamma: lgamma, pnorm: pnorm, qnorm: qnorm, dnorm: dnorm, pt: pt, qt: qt, pchisq: pchisq, pchisqUpper: pchisqUpper, qchisq: qchisq, pf: pf, pbeta: pbeta, pgamma: pgamma };
  function p2z(z) { return Math.min(1, 2 * normTail(Math.abs(z))); }
  function p2t(t, df) { return Math.min(1, 2 * ptTail(Math.abs(t), df)); }

  // ================================================================== small linear algebra
  function zeros(n, m) { var a = []; for (var i = 0; i < n; i++) { a.push(new Array(m).fill(0)); } return a; }
  function T(A) { return A[0].map(function (_, j) { return A.map(function (r) { return r[j]; }); }); }
  function mul(A, B) {
    var n = A.length, m = B[0].length, k = B.length, C = zeros(n, m);
    for (var i = 0; i < n; i++) for (var l = 0; l < k; l++) { var a = A[i][l]; if (a) for (var j = 0; j < m; j++) C[i][j] += a * B[l][j]; }
    return C;
  }
  function inv(A) {
    var n = A.length, M = A.map(function (r, i) { return r.concat(Array.from({ length: n }, function (_, j) { return i === j ? 1 : 0; })); });
    for (var c = 0; c < n; c++) {
      var p = c; for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-300) throw new Error('SINGULAR');
      var tmp = M[c]; M[c] = M[p]; M[p] = tmp;
      var piv = M[c][c]; for (var j = 0; j < 2 * n; j++) M[c][j] /= piv;
      for (r = 0; r < n; r++) if (r !== c) { var f = M[r][c]; if (f) for (j = 0; j < 2 * n; j++) M[r][j] -= f * M[c][j]; }
    }
    return M.map(function (r) { return r.slice(n); });
  }
  function det2(S) { return S[0][0] * S[1][1] - S[0][1] * S[1][0]; }
  ME.linalg = { mul: mul, inv: inv, T: T };

  // ================================================================== helpers
  var Z975 = 1.959963984540054;
  function sum(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s; }
  function num(v) { if (v === '' || v === null || v === undefined) return NaN; var x = typeof v === 'number' ? v : Number(String(v).replace(',', '.')); return x; }
  function ok(x) { return typeof x === 'number' && isFinite(x); }
  function crit(level) { return qnorm(1 - (1 - (level || 0.95)) / 2); }
  ME.util = { num: num, crit: crit };

  // ================================================================== effect sizes
  // Each returns { yi, vi, ok, note } per row; "note" explains excluded studies.
  var MEASURES = {
    OR: { type: 'binary', ratio: true, label: 'Odds ratio' }, RR: { type: 'binary', ratio: true, label: 'Risk ratio' }, RD: { type: 'binary', ratio: false, label: 'Risk difference' },
    PETO: { type: 'binary', ratio: true, label: 'Peto odds ratio' },
    MD: { type: 'continuous', ratio: false, label: 'Mean difference' }, SMD: { type: 'continuous', ratio: false, label: 'Standardised mean difference (Hedges g)' },
    ROM: { type: 'continuous', ratio: true, label: 'Ratio of means' },
    GEN: { type: 'generic', ratio: false, label: 'Generic inverse variance' }, GENR: { type: 'generic', ratio: true, label: 'Generic inverse variance (ratio)' },
    HR: { type: 'generic', ratio: true, label: 'Hazard ratio' },
    PLO: { type: 'proportion', ratio: false, label: 'Proportion (logit)' }, PFT: { type: 'proportion', ratio: false, label: 'Proportion (Freeman-Tukey)' }, PR: { type: 'proportion', ratio: false, label: 'Proportion (raw)' },
    ZCOR: { type: 'correlation', ratio: false, label: 'Correlation (Fisher z)' }, MN: { type: 'mean', ratio: false, label: 'Mean' }
  };
  ME.MEASURES = MEASURES;
  function hedgesJ(m) { return m > 1 ? Math.exp(lgamma(m / 2) - 0.5 * Math.log(m / 2) - lgamma((m - 1) / 2)) : NaN; }
  ME.hedgesJ = hedgesJ;

  // rows: binary { e1, n1, e2, n2 } · continuous { m1, sd1, n1, m2, sd2, n2 } · generic { est, se } or { est, lo, hi }
  //       proportion { e, n } · correlation { r, n } · mean { m, sd, n }.  opts: { cc: 0.5, allZero: 'drop' }
  ME.effect = function (rows, measure, opts) {
    opts = opts || {}; var cc = opts.cc === undefined ? 0.5 : Number(opts.cc), M = MEASURES[measure];
    if (!M) throw new Error('MEASURE');
    return rows.map(function (r) {
      var o = { yi: NaN, vi: NaN, ok: false, note: '' };
      if (M.type === 'binary') {
        var a = num(r.e1), n1 = num(r.n1), c = num(r.e2), n2 = num(r.n2);
        if (![a, n1, c, n2].every(ok) || n1 <= 0 || n2 <= 0 || a < 0 || c < 0 || a > n1 || c > n2) { o.note = 'data'; return o; }
        var b = n1 - a, d = n2 - c;
        if (measure === 'RD') { var p1 = a / n1, p2 = c / n2; o.yi = p1 - p2; o.vi = p1 * (1 - p1) / n1 + p2 * (1 - p2) / n2; if (o.vi <= 0) { o.vi = (a + cc) * (b + cc) / Math.pow(n1 + 2 * cc, 3) + (c + cc) * (d + cc) / Math.pow(n2 + 2 * cc, 3); o.note = 'cc'; } }
        else if (measure === 'PETO') {
          var N = n1 + n2, E = (a + c) * n1 / N, V = (a + c) * (b + d) * n1 * n2 / (N * N * (N - 1));
          if (!(V > 0)) { o.note = 'zero'; return o; }
          o.yi = (a - E) / V; o.vi = 1 / V;
        } else {
          if ((a === 0 && c === 0) || (b === 0 && d === 0)) { o.note = 'double-zero'; return o; }
          if (a === 0 || b === 0 || c === 0 || d === 0) { a += cc; b += cc; c += cc; d += cc; n1 = a + b; n2 = c + d; o.note = 'cc'; }
          if (measure === 'OR') { o.yi = Math.log(a * d / (b * c)); o.vi = 1 / a + 1 / b + 1 / c + 1 / d; }
          else { o.yi = Math.log((a / n1) / (c / n2)); o.vi = 1 / a - 1 / n1 + 1 / c - 1 / n2; }
        }
      } else if (M.type === 'continuous') {
        var m1 = num(r.m1), s1 = num(r.sd1), q1 = num(r.n1), m2 = num(r.m2), s2 = num(r.sd2), q2 = num(r.n2);
        if (![m1, s1, q1, m2, s2, q2].every(ok) || s1 <= 0 || s2 <= 0 || q1 < 2 || q2 < 2) { o.note = 'data'; return o; }
        if (measure === 'MD') { o.yi = m1 - m2; o.vi = s1 * s1 / q1 + s2 * s2 / q2; }
        else if (measure === 'ROM') { if (m1 <= 0 || m2 <= 0) { o.note = 'data'; return o; } o.yi = Math.log(m1 / m2); o.vi = s1 * s1 / (q1 * m1 * m1) + s2 * s2 / (q2 * m2 * m2); }
        else {
          var mm = q1 + q2 - 2, sp = Math.sqrt(((q1 - 1) * s1 * s1 + (q2 - 1) * s2 * s2) / mm), g = hedgesJ(mm) * (m1 - m2) / sp;
          o.yi = g; o.vi = 1 / q1 + 1 / q2 + g * g / (2 * (q1 + q2));
        }
      } else if (M.type === 'generic') {
        var est = num(r.est), se = num(r.se), lo = num(r.lo), hi = num(r.hi), lvl = num(r.level) || 0.95;
        if (M.ratio) { if (!(est > 0)) { o.note = 'data'; return o; } est = Math.log(est); if (ok(lo) && ok(hi)) { if (!(lo > 0 && hi > 0)) { o.note = 'data'; return o; } lo = Math.log(lo); hi = Math.log(hi); } }
        if (!ok(se) && ok(lo) && ok(hi)) se = (hi - lo) / (2 * crit(lvl));
        if (!ok(est) || !(se > 0)) { o.note = 'data'; return o; }
        o.yi = est; o.vi = se * se;
      } else if (M.type === 'proportion') {
        var x = num(r.e), n = num(r.n);
        if (!ok(x) || !ok(n) || n <= 0 || x < 0 || x > n) { o.note = 'data'; return o; }
        if (measure === 'PLO') { if (x === 0 || x === n) { x += cc; n += 2 * cc; o.note = 'cc'; } o.yi = Math.log(x / (n - x)); o.vi = 1 / x + 1 / (n - x); }
        else if (measure === 'PFT') { o.yi = 0.5 * (Math.asin(Math.sqrt(x / (n + 1))) + Math.asin(Math.sqrt((x + 1) / (n + 1)))); o.vi = 1 / (4 * n + 2); }
        else { var p = x / n; o.yi = p; o.vi = p * (1 - p) / n; if (!(o.vi > 0)) { o.vi = (x + cc) * (n - x + cc) / Math.pow(n + 2 * cc, 3); o.note = 'cc'; } }
        o.n = num(r.n);
      } else if (M.type === 'correlation') {
        var rr = num(r.r), nn = num(r.n);
        if (!ok(rr) || !ok(nn) || nn < 4 || Math.abs(rr) >= 1) { o.note = 'data'; return o; }
        o.yi = 0.5 * Math.log((1 + rr) / (1 - rr)); o.vi = 1 / (nn - 3);
      } else if (M.type === 'mean') {
        var mu = num(r.m), sd = num(r.sd), nm = num(r.n);
        if (!ok(mu) || !(sd > 0) || !(nm > 1)) { o.note = 'data'; return o; }
        o.yi = mu; o.vi = sd * sd / nm;
      }
      o.ok = ok(o.yi) && o.vi > 0;
      return o;
    });
  };

  // Back-transformation for display (ratios are pooled on the log scale)
  ME.back = function (measure, y, nHarmonic) {
    var M = MEASURES[measure] || {};
    if (!ok(y)) return y;
    if (M.ratio) return Math.exp(y);
    if (measure === 'PLO') return 1 / (1 + Math.exp(-y));
    if (measure === 'PFT') return ipft(y, nHarmonic);
    if (measure === 'ZCOR') return Math.tanh(y);
    return y;
  };
  // inverse Freeman-Tukey double arcsine with the harmonic mean of the sample sizes (Miller 1978)
  function pft(x, n) { return 0.5 * (Math.asin(Math.sqrt(x * n / (n + 1))) + Math.asin(Math.sqrt((x * n + 1) / (n + 1)))); }
  function ipft(t, n) {
    if (!(n > 0)) n = 1e9;
    if (t < pft(0, n)) return 0;
    if (t > pft(1, n)) return 1;
    var s = Math.sin(2 * t), v = s + (s - 1 / s) / n;
    var p = 0.5 * (1 - Math.sign(Math.cos(2 * t)) * Math.sqrt(Math.max(0, 1 - v * v)));
    return Math.min(1, Math.max(0, p));
  }
  ME.ipft = ipft;

  // ================================================================== pooling
  var METHODS = { FE: 'Fixed effect (inverse variance)', DL: 'DerSimonian-Laird', REML: 'Restricted maximum likelihood', ML: 'Maximum likelihood', PM: 'Paule-Mandel', HE: 'Hedges' };
  ME.METHODS = METHODS;
  function feFit(y, v) { var w = v.map(function (x) { return 1 / x; }), sw = sum(w), mu = sum(w.map(function (wi, i) { return wi * y[i]; })) / sw; return { w: w, sw: sw, mu: mu }; }
  function qstat(y, v, tau2) { var w = v.map(function (x) { return 1 / (x + tau2); }), sw = sum(w), mu = 0, i; for (i = 0; i < y.length; i++) mu += w[i] * y[i]; mu /= sw; var q = 0; for (i = 0; i < y.length; i++) q += w[i] * (y[i] - mu) * (y[i] - mu); return q; }
  function tau2Of(y, v, method, opts) {
    var k = y.length; opts = opts || {};
    if (method === 'FE' || k < 2) return 0;
    var fe = feFit(y, v), Q = qstat(y, v, 0);
    if (method === 'DL') { var c = fe.sw - sum(fe.w.map(function (x) { return x * x; })) / fe.sw; return Math.max(0, (Q - (k - 1)) / c); }
    if (method === 'HE') { var m = sum(y) / k, ss = sum(y.map(function (x) { return (x - m) * (x - m); })); return Math.max(0, ss / (k - 1) - sum(v) / k); }
    if (method === 'PM') {
      if (Q <= k - 1) return 0;
      var lo = 0, hi = Math.max(1e-4, 10 * (sum(y.map(function (x) { return x * x; })) / k));
      while (qstat(y, v, hi) > k - 1) hi *= 2;
      for (var it = 0; it < 300; it++) { var mid = (lo + hi) / 2; if (qstat(y, v, mid) > k - 1) lo = mid; else hi = mid; if (hi - lo < 1e-12 * Math.max(1, mid)) break; }
      return (lo + hi) / 2;
    }
    // REML / ML by Fisher scoring, started at DL, with step halving
    var t2 = tau2Of(y, v, 'DL'), reml = method === 'REML';
    for (var iter = 0; iter < 500; iter++) {
      var w = v.map(function (x) { return 1 / (x + t2); }), sw = sum(w), mu = 0, i;
      for (i = 0; i < k; i++) mu += w[i] * y[i]; mu /= sw;
      var sw2 = 0, sw3 = 0, swr = 0;
      for (i = 0; i < k; i++) { sw2 += w[i] * w[i]; sw3 += w[i] * w[i] * w[i]; swr += w[i] * w[i] * (y[i] - mu) * (y[i] - mu); }
      var score = reml ? swr - sw + sw2 / sw : swr - sw;
      var info = reml ? sw2 - 2 * sw3 / sw + (sw2 / sw) * (sw2 / sw) : sw2;
      var step = score / info, nt = t2 + step;
      if (nt < 0) nt = 0;
      if (Math.abs(nt - t2) < 1e-12 * Math.max(1, t2)) { t2 = nt; break; }
      t2 = nt;
    }
    return Math.max(0, t2);
  }
  ME.tau2 = tau2Of;
  // Q-profile confidence interval for tau2 (Viechtbauer 2007)
  function tau2CI(y, v, level) {
    var k = y.length; if (k < 2) return [NaN, NaN];
    var a = 1 - (level || 0.95), up = qchisq(1 - a / 2, k - 1), lw = qchisq(a / 2, k - 1);
    function solve(target) {
      if (qstat(y, v, 0) < target) return 0;
      var lo = 0, hi = 1; while (qstat(y, v, hi) > target && hi < 1e8) hi *= 2;
      for (var i = 0; i < 300; i++) { var m = (lo + hi) / 2; if (qstat(y, v, m) > target) lo = m; else hi = m; if (hi - lo < 1e-12 * Math.max(1, m)) break; }
      return (lo + hi) / 2;
    }
    return [solve(up), solve(lw)];
  }
  ME.tau2CI = tau2CI;

  // pool(y, v, opts) opts: { method: 'REML', hksj: false, level: 0.95, pi: true }
  ME.pool = function (y, v, opts) {
    opts = opts || {};
    var method = opts.method || 'REML', level = opts.level || 0.95, k = y.length, zc = crit(level);
    if (k < 1) throw new Error('NO_STUDIES');
    var Q = k > 1 ? qstat(y, v, 0) : 0, df = k - 1, fe = feFit(y, v);
    var sw2 = sum(fe.w.map(function (x) { return x * x; })), s2typ = k > 1 ? (k - 1) * fe.sw / (fe.sw * fe.sw - sw2) : NaN;
    var t2 = tau2Of(y, v, method, opts), w = v.map(function (x) { return 1 / (x + t2); }), sw = sum(w), mu = 0, i;
    for (i = 0; i < k; i++) mu += w[i] * y[i]; mu /= sw;
    var se = Math.sqrt(1 / sw), test = 'z', dfT = Infinity, cr = zc;
    if (opts.hksj && k > 1) {
      var q = 0; for (i = 0; i < k; i++) q += w[i] * (y[i] - mu) * (y[i] - mu); q /= (k - 1);
      se = Math.sqrt(q / sw); test = 't'; dfT = k - 1; cr = qt(1 - (1 - level) / 2, dfT);
    }
    var stat = mu / se, p = test === 't' ? p2t(stat, dfT) : p2z(stat);
    var tci = method === 'FE' ? [NaN, NaN] : tau2CI(y, v, level);
    var I2 = method === 'FE' ? (Q > df ? (Q - df) / Q : 0) : t2 / (t2 + s2typ), H2 = method === 'FE' ? (df > 0 ? Q / df : NaN) : (t2 + s2typ) / s2typ;
    var res = {
      k: k, method: method, est: mu, se: se, lo: mu - cr * se, hi: mu + cr * se, stat: stat, test: test, df: dfT, p: p,
      tau2: t2, tau: Math.sqrt(t2), tau2ci: tci, I2: k > 1 ? I2 : 0, I2ci: method === 'FE' || k < 2 ? [NaN, NaN] : [tci[0] / (tci[0] + s2typ), tci[1] / (tci[1] + s2typ)], H2: H2,
      Q: Q, Qdf: df, Qp: k > 1 ? pchisqUpper(Q, df) : NaN,
      weights: w.map(function (x) { return 100 * x / sw; }), wRaw: w, level: level
    };
    if (method !== 'FE' && k >= 3) { var tp = qt(1 - (1 - level) / 2, k - 2), sp = Math.sqrt(t2 + se * se); res.pi = [mu - tp * sp, mu + tp * sp]; }
    return res;
  };

  // Mantel-Haenszel fixed effect for binary data (OR with Robins-Breslow-Greenland variance; RR and RD with Greenland-Robins)
  ME.mh = function (rows, measure, level) {
    var zc = crit(level || 0.95), S = { R: 0, S: 0, PR: 0, PS_QR: 0, QS: 0, num: 0, den: 0, P: 0, rd: 0, w: 0, vnum: 0 }, used = 0;
    var parts = rows.map(function (r) { return { a: num(r.e1), n1: num(r.n1), c: num(r.e2), n2: num(r.n2) }; }).filter(function (r) { return [r.a, r.n1, r.c, r.n2].every(ok) && r.n1 > 0 && r.n2 > 0; });
    var wts = [];
    parts.forEach(function (r) {
      var a = r.a, b = r.n1 - r.a, c = r.c, d = r.n2 - r.c, N = r.n1 + r.n2;
      if (measure === 'OR') {
        if ((a === 0 && c === 0) || (b === 0 && d === 0)) { wts.push(0); return; }
        var Ri = a * d / N, Si = b * c / N, Pi = (a + d) / N, Qi = (b + c) / N;
        S.R += Ri; S.S += Si; S.PR += Pi * Ri; S.PS_QR += Pi * Si + Qi * Ri; S.QS += Qi * Si; wts.push(Si); used++;
      } else if (measure === 'RR') {
        if (a === 0 && c === 0) { wts.push(0); return; }
        S.num += a * r.n2 / N; S.den += c * r.n1 / N; S.P += (r.n1 * r.n2 * (a + c) - a * c * N) / (N * N); wts.push(c * r.n1 / N); used++;
      } else {
        var wi = r.n1 * r.n2 / N; S.rd += (a * r.n2 - c * r.n1) / N; S.w += wi;
        S.vnum += (a * b * Math.pow(r.n2, 3) + c * d * Math.pow(r.n1, 3)) / (r.n1 * r.n2 * N * N); wts.push(wi); used++;
      }
    });
    var est, se;
    if (measure === 'OR') { est = Math.log(S.R / S.S); se = Math.sqrt(S.PR / (2 * S.R * S.R) + S.PS_QR / (2 * S.R * S.S) + S.QS / (2 * S.S * S.S)); }
    else if (measure === 'RR') { est = Math.log(S.num / S.den); se = Math.sqrt(S.P / (S.num * S.den)); }
    else { est = S.rd / S.w; se = Math.sqrt(S.vnum / (S.w * S.w)); }
    var tw = sum(wts);
    return { method: 'MH', k: used, est: est, se: se, lo: est - zc * se, hi: est + zc * se, stat: est / se, p: p2z(est / se), test: 'z', weights: wts.map(function (x) { return tw ? 100 * x / tw : 0; }) };
  };

  // Full meta-analysis of one outcome. studies: [{ id, label, ...data, group, year, mods }]
  // opts: { measure, method: 'REML', model: 'random'|'fixed', mh: true, hksj, level, cc }
  ME.analyse = function (studies, opts) {
    opts = opts || {}; var measure = opts.measure || 'OR', M = MEASURES[measure], level = opts.level || 0.95;
    var es = ME.effect(studies, measure, { cc: opts.cc });
    var used = [], excluded = [];
    studies.forEach(function (s, i) { if (es[i].ok) used.push({ s: s, yi: es[i].yi, vi: es[i].vi, n: es[i].n, note: es[i].note, idx: i }); else excluded.push({ s: s, note: es[i].note }); });
    if (!used.length) throw new Error('NO_STUDIES');
    var y = used.map(function (u) { return u.yi; }), v = used.map(function (u) { return u.vi; });
    var fixed = ME.pool(y, v, { method: 'FE', level: level });
    if (opts.mh && M.type === 'binary' && measure !== 'PETO') {
      var mh = ME.mh(used.map(function (u) { return u.s; }), measure, level);
      fixed = Object.assign({}, fixed, { est: mh.est, se: mh.se, lo: mh.lo, hi: mh.hi, stat: mh.stat, p: mh.p, weights: mh.weights, method: 'MH' });
    }
    var random = ME.pool(y, v, { method: opts.method === 'FE' ? 'DL' : (opts.method || 'REML'), hksj: !!opts.hksj, level: level });
    var nh = 0; if (measure === 'PFT') { nh = used.length / sum(used.map(function (u) { return 1 / u.n; })); }
    var zc = crit(level);
    return {
      measure: measure, ratio: !!M.ratio, level: level, model: opts.model === 'fixed' ? 'fixed' : 'random', method: random.method, hksj: !!opts.hksj, nHarm: nh,
      studies: used.map(function (u, i) {
        var se = Math.sqrt(u.vi);
        return { id: u.s.id, label: u.s.label, group: u.s.group, year: u.s.year, raw: u.s, yi: u.yi, vi: u.vi, se: se, lo: u.yi - zc * se, hi: u.yi + zc * se, wF: fixed.weights[i], wR: random.weights[i], note: u.note, n: u.n };
      }),
      excluded: excluded, fixed: fixed, random: random, main: opts.model === 'fixed' ? fixed : random
    };
  };

  // ================================================================== subgroups
  ME.subgroups = function (studies, opts) {
    var groups = {}, order = [];
    studies.forEach(function (s) { var g = s.group === undefined || s.group === null || s.group === '' ? '(?)' : String(s.group); if (!groups[g]) { groups[g] = []; order.push(g); } groups[g].push(s); });
    var out = order.map(function (g) { var r = null, err = ''; try { r = ME.analyse(groups[g], opts); } catch (e) { err = e.message; } return { group: g, res: r, error: err }; }).filter(function (x) { return x.res; });
    function between(which) {
      var est = out.map(function (o) { return o.res[which].est; }), se = out.map(function (o) { return o.res[which].se; });
      if (est.length < 2) return null;
      var Q = qstat(est, se.map(function (s) { return s * s; }), 0), df = est.length - 1;
      return { Q: Q, df: df, p: pchisqUpper(Q, df), I2: Q > df ? (Q - df) / Q : 0 };
    }
    return { groups: out, testFixed: between('fixed'), testRandom: between('random'), overall: ME.analyse(studies, opts) };
  };

  // ================================================================== meta-regression (mixed effects, REML/ML/DL/FE)
  // X: k x p design including the intercept column. opts: { method, knha, level }
  ME.metareg = function (y, v, X, opts) {
    opts = opts || {}; var method = opts.method || 'REML', k = y.length, p = X[0].length, level = opts.level || 0.95;
    if (k <= p) throw new Error('TOO_FEW');
    function fit(t2) {
      var w = v.map(function (x) { return 1 / (x + t2); }), XtW = T(X).map(function (r) { return r.map(function (x, i) { return x * w[i]; }); });
      var A = inv(mul(XtW, X)), b = mul(A, mul(XtW, y.map(function (x) { return [x]; }))).map(function (r) { return r[0]; });
      var res = y.map(function (yi, i) { var f = 0; for (var j = 0; j < p; j++) f += X[i][j] * b[j]; return yi - f; });
      return { w: w, A: A, b: b, res: res, rss: sum(res.map(function (r, i) { return w[i] * r * r; })) };
    }
    function Pmat(t2) {
      var f = fit(t2), W = f.w, XA = mul(X, f.A), P = zeros(k, k);
      for (var i = 0; i < k; i++) for (var j = 0; j < k; j++) { var s = 0; for (var l = 0; l < p; l++) s += XA[i][l] * X[j][l]; P[i][j] = (i === j ? W[i] : 0) - W[i] * s * W[j]; }
      return P;
    }
    var t2 = 0;
    if (method === 'DL') {
      var f0 = fit(0), P0 = Pmat(0), trP = 0; for (var i = 0; i < k; i++) trP += P0[i][i];
      t2 = Math.max(0, (f0.rss - (k - p)) / trP);
    } else if (method === 'REML' || method === 'ML') {
      var f1 = fit(0), P1 = Pmat(0), tr1 = 0; for (i = 0; i < k; i++) tr1 += P1[i][i];
      t2 = Math.max(0, (f1.rss - (k - p)) / tr1);
      for (var it = 0; it < 300; it++) {
        var P = Pmat(t2), Py = P.map(function (r) { return sum(r.map(function (x, j) { return x * y[j]; })); }), PP = mul(P, P), trP2 = 0, trPP = 0, yPPy = sum(Py.map(function (x) { return x * x; }));
        for (i = 0; i < k; i++) { trP2 += P[i][i]; trPP += PP[i][i]; }
        var score, info;
        if (method === 'REML') { score = yPPy - trP2; info = trPP; }
        else { var fw = fit(t2), W2 = fw.w.map(function (x) { return x * x; }); score = sum(fw.res.map(function (r, j) { return r * r * W2[j]; })) - sum(fw.w); info = sum(W2); }
        var nt = Math.max(0, t2 + score / info);
        if (Math.abs(nt - t2) < 1e-12 * Math.max(1, t2)) { t2 = nt; break; }
        t2 = nt;
      }
    }
    var F = fit(t2), fFE = fit(0), QE = fFE.rss, dfE = k - p;
    var s2 = opts.knha ? F.rss / (k - p) : 1, V = F.A.map(function (r) { return r.map(function (x) { return x * s2; }); });
    var dfT = opts.knha ? k - p : Infinity, cr = opts.knha ? qt(1 - (1 - level) / 2, dfT) : crit(level);
    var coefs = F.b.map(function (b, j) { var se = Math.sqrt(V[j][j]), st = b / se; return { b: b, se: se, stat: st, p: opts.knha ? p2t(st, dfT) : p2z(st), lo: b - cr * se, hi: b + cr * se }; });
    var QM = NaN, QMp = NaN, QMdf = p - 1;
    if (p > 1) {
      var idx = []; for (var j = 1; j < p; j++) idx.push(j);
      var bs = idx.map(function (j) { return [F.b[j]]; }), Vs = inv(idx.map(function (a) { return idx.map(function (c) { return V[a][c]; }); }));
      QM = mul(mul(T(bs), Vs), bs)[0][0];
      if (opts.knha) { QM /= QMdf; QMp = 1 - pf(QM, QMdf, k - p); } else QMp = pchisqUpper(QM, QMdf);
    }
    var t2null = method === 'FE' ? 0 : (k > 1 ? tau2Of(y, v, method === 'DL' ? 'DL' : method) : 0);
    return { k: k, p: p, method: method, tau2: t2, coefs: coefs, vcov: V, QE: QE, QEdf: dfE, QEp: pchisqUpper(QE, dfE), QM: QM, QMdf: QMdf, QMp: QMp, test: opts.knha ? 'F' : 'chi2',
      R2: t2null > 0 ? Math.max(0, (t2null - t2) / t2null) : NaN, fitted: X.map(function (r) { return sum(r.map(function (x, jj) { return x * F.b[jj]; })); }), w: F.w };
  };
  // Design matrix from moderator columns (numbers stay numeric; text becomes dummy variables against the first level)
  ME.design = function (studies, mods) {
    var cols = [], names = ['intercept'];
    (mods || []).forEach(function (m) {
      var vals = studies.map(function (s) { return s.mods ? s.mods[m] : undefined; });
      var numeric = vals.every(function (x) { return x !== '' && x !== undefined && x !== null && isFinite(num(x)); });
      if (numeric) { cols.push(vals.map(num)); names.push(m); }
      else {
        var lv = []; vals.forEach(function (x) { x = String(x === undefined || x === null ? '' : x); if (lv.indexOf(x) < 0) lv.push(x); });
        lv.slice(1).forEach(function (l) { cols.push(vals.map(function (x) { return String(x === undefined || x === null ? '' : x) === l ? 1 : 0; })); names.push(m + ': ' + l); });
      }
    });
    return { X: studies.map(function (_, i) { return [1].concat(cols.map(function (c) { return c[i]; })); }), names: names };
  };

  // ================================================================== small-study effects
  // Egger's regression test: standard normal deviate (y/se) on precision (1/se), ordinary least squares
  ME.egger = function (y, v) {
    var k = y.length; if (k < 3) return null;
    var se = v.map(Math.sqrt), Y = y.map(function (yi, i) { return yi / se[i]; }), Xp = se.map(function (s) { return 1 / s; });
    var mx = sum(Xp) / k, my = sum(Y) / k, sxx = 0, sxy = 0, i;
    for (i = 0; i < k; i++) { sxx += (Xp[i] - mx) * (Xp[i] - mx); sxy += (Xp[i] - mx) * (Y[i] - my); }
    var slope = sxy / sxx, icpt = my - slope * mx, rss = 0;
    for (i = 0; i < k; i++) { var r = Y[i] - icpt - slope * Xp[i]; rss += r * r; }
    var s2 = rss / (k - 2), seI = Math.sqrt(s2 * (1 / k + mx * mx / sxx)), t = icpt / seI;
    return { intercept: icpt, se: seI, t: t, df: k - 2, p: p2t(t, k - 2), slope: slope, lo: icpt - qt(0.975, k - 2) * seI, hi: icpt + qt(0.975, k - 2) * seI };
  };
  // Begg and Mazumdar rank correlation: Kendall's tau-b between standardised effects and variances (normal approximation)
  ME.begg = function (y, v) {
    var k = y.length; if (k < 3) return null;
    var fe = feFit(y, v), ys = y.map(function (yi, i) { return (yi - fe.mu) / Math.sqrt(v[i] - 1 / fe.sw); });
    return kendall(ys, v);
  };
  function kendall(x, y) {
    var n = x.length, C = 0, D = 0, tx = 0, ty = 0;
    for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
      var a = Math.sign(x[i] - x[j]), b = Math.sign(y[i] - y[j]);
      if (a === 0 && b === 0) continue; if (a === 0) { tx++; continue; } if (b === 0) { ty++; continue; }
      if (a === b) C++; else D++;
    }
    var n0 = n * (n - 1) / 2, tau = (C - D) / Math.sqrt((C + D + tx) * (C + D + ty));
    function ties(a) { var m = {}; a.forEach(function (z) { m[z] = (m[z] || 0) + 1; }); return Object.keys(m).map(function (k2) { return m[k2]; }).filter(function (c) { return c > 1; }); }
    var t1 = ties(x), t2 = ties(y);
    var v0 = n * (n - 1) * (2 * n + 5), vt = sum(t1.map(function (t) { return t * (t - 1) * (2 * t + 5); })), vu = sum(t2.map(function (t) { return t * (t - 1) * (2 * t + 5); }));
    var v1 = sum(t1.map(function (t) { return t * (t - 1); })) * sum(t2.map(function (t) { return t * (t - 1); })) / (2 * n * (n - 1));
    var v2 = sum(t1.map(function (t) { return t * (t - 1) * (t - 2); })) * sum(t2.map(function (t) { return t * (t - 1) * (t - 2); })) / (9 * n * (n - 1) * (n - 2));
    var vs = (v0 - vt - vu) / 18 + v1 + v2, z = (C - D) / Math.sqrt(vs);
    return { tau: tau, z: z, p: p2z(z), n0: n0 };
  }
  ME.kendall = kendall;

  // Trim-and-fill (Duval and Tweedie), estimator L0 or R0; side estimated from the sign of the y ~ sqrt(v) slope
  ME.trimfill = function (y, v, opts) {
    opts = opts || {}; var method = opts.method || 'REML', est = opts.estimator || 'L0', k = y.length;
    if (k < 3) return null;
    var side = opts.side;
    if (!side) {
      var X = v.map(function (x) { return [1, Math.sqrt(x)]; }), mr;
      try { mr = ME.metareg(y, v, X, { method: method === 'FE' ? 'FE' : method }); side = mr.coefs[1].b < 0 ? 'right' : 'left'; } catch (e) { side = 'left'; }
    }
    var flip = side === 'right' ? -1 : 1;
    var idx = y.map(function (_, i) { return i; }).sort(function (a, b) { return flip * y[a] - flip * y[b]; });
    var ys = idx.map(function (i) { return flip * y[i]; }), vs = idx.map(function (i) { return v[i]; });
    var k0 = 0, prev = -1, b = 0, iter = 0;
    while (k0 !== prev && iter < 100) {
      prev = k0; iter++;
      var yt = ys.slice(0, k - k0), vt = vs.slice(0, k - k0);
      b = ME.pool(yt, vt, { method: method }).est;
      var yc = ys.map(function (x) { return x - b; }), order = yc.map(function (_, i) { return i; }).sort(function (a, c) { return Math.abs(yc[a]) - Math.abs(yc[c]) || a - c; });
      var rank = new Array(k); order.forEach(function (o, r) { rank[o] = r + 1; });
      var signed = yc.map(function (x, i) { return Math.sign(x) * rank[i]; });
      if (est === 'R0') { var negs = signed.filter(function (s) { return s < 0; }).map(function (s) { return -s; }); k0 = (k - (negs.length ? Math.max.apply(null, negs) : 0)) - 1; }
      else { var Sr = sum(signed.filter(function (s) { return s > 0; })); k0 = (4 * Sr - k * (k + 1)) / (2 * k - 1); }
      k0 = Math.max(0, Math.round(k0));
      if (k0 >= k - 1) { k0 = Math.max(0, k - 2); break; }
    }
    var fy = [], fv = [];
    for (var i = k - k0; i < k; i++) { fy.push(flip * (2 * b - ys[i])); fv.push(vs[i]); }
    var filled = k0 ? ME.pool(y.concat(fy), v.concat(fv), { method: method }) : ME.pool(y, v, { method: method });
    return { k0: k0, side: side, estimator: est, fillY: fy, fillV: fv, adjusted: filled };
  };

  ME.leaveOneOut = function (y, v, opts) {
    return y.map(function (_, i) { var yy = y.filter(function (_, j) { return j !== i; }), vv = v.filter(function (_, j) { return j !== i; }); return yy.length ? ME.pool(yy, vv, opts) : null; });
  };
  ME.cumulative = function (y, v, order, opts) {
    var out = []; for (var i = 1; i <= order.length; i++) { var ids = order.slice(0, i); out.push(ME.pool(ids.map(function (j) { return y[j]; }), ids.map(function (j) { return v[j]; }), opts)); }
    return out;
  };
  // Baujat plot: contribution to Q (x) against influence on the fixed-effect estimate (y)
  ME.baujat = function (y, v) {
    var fe = feFit(y, v);
    return y.map(function (yi, i) {
      var yy = y.filter(function (_, j) { return j !== i; }), vv = v.filter(function (_, j) { return j !== i; }), f = feFit(yy, vv);
      return { x: (yi - fe.mu) * (yi - fe.mu) / v[i], y: (fe.mu - f.mu) * (fe.mu - f.mu) / (1 / f.sw) };
    });
  };

  // ================================================================== diagnostic test accuracy: bivariate model (Reitsma 2005), REML
  // rows: { tp, fp, fn, tn }. Returns pooled sensitivity/specificity, DOR, LR+, LR-, SROC curve and regions.
  ME.dta = function (rows, opts) {
    opts = opts || {}; var cc = opts.cc === undefined ? 0.5 : opts.cc, level = opts.level || 0.95, zc = crit(level);
    var data = [];
    rows.forEach(function (r, i) {
      var tp = num(r.tp), fp = num(r.fp), fn = num(r.fn), tn = num(r.tn);
      if (![tp, fp, fn, tn].every(ok) || tp + fn <= 0 || tn + fp <= 0) return;
      var raw = { tp: tp, fp: fp, fn: fn, tn: tn };
      if (tp === 0 || fp === 0 || fn === 0 || tn === 0) { tp += cc; fp += cc; fn += cc; tn += cc; }
      data.push({ i: i, y1: Math.log(tp / fn), y2: Math.log(tn / fp), v1: 1 / tp + 1 / fn, v2: 1 / tn + 1 / fp, sens: raw.tp / (raw.tp + raw.fn), spec: raw.tn / (raw.tn + raw.fp), raw: raw, label: r.label, id: r.id });
    });
    var k = data.length; if (k < 3) throw new Error('TOO_FEW');
    function gls(th) {
      var t1 = Math.exp(th[0]), t2 = Math.exp(th[1]), rho = Math.tanh(th[2]);
      var SW = [[0, 0], [0, 0]], Swy = [0, 0], Vi = [], ldet = 0;
      data.forEach(function (d) {
        var V = [[d.v1 + t1 * t1, rho * t1 * t2], [rho * t1 * t2, d.v2 + t2 * t2]], dt = det2(V), Iv = [[V[1][1] / dt, -V[0][1] / dt], [-V[1][0] / dt, V[0][0] / dt]];
        ldet += Math.log(dt); Vi.push(Iv);
        SW[0][0] += Iv[0][0]; SW[0][1] += Iv[0][1]; SW[1][0] += Iv[1][0]; SW[1][1] += Iv[1][1];
        Swy[0] += Iv[0][0] * d.y1 + Iv[0][1] * d.y2; Swy[1] += Iv[1][0] * d.y1 + Iv[1][1] * d.y2;
      });
      var dS = det2(SW), C = [[SW[1][1] / dS, -SW[0][1] / dS], [-SW[1][0] / dS, SW[0][0] / dS]], mu = [C[0][0] * Swy[0] + C[0][1] * Swy[1], C[1][0] * Swy[0] + C[1][1] * Swy[1]];
      var quad = 0; data.forEach(function (d, j) { var r1 = d.y1 - mu[0], r2 = d.y2 - mu[1], I = Vi[j]; quad += r1 * (I[0][0] * r1 + I[0][1] * r2) + r2 * (I[1][0] * r1 + I[1][1] * r2); });
      return { mu: mu, C: C, ll: -0.5 * (ldet + Math.log(dS) + quad), t1: t1, t2: t2, rho: rho };
    }
    var y1 = data.map(function (d) { return d.y1; }), y2 = data.map(function (d) { return d.y2; });
    var s1 = Math.sqrt(Math.max(0.01, tau2Of(y1, data.map(function (d) { return d.v1; }), 'DL'))), s2 = Math.sqrt(Math.max(0.01, tau2Of(y2, data.map(function (d) { return d.v2; }), 'DL')));
    var best = nelderMead(function (th) { var g = gls(th); return isFinite(g.ll) ? -g.ll : 1e10; }, [Math.log(s1), Math.log(s2), 0], 3000);
    // polish with a few restarts
    for (var r = 0; r < 3; r++) best = nelderMead(function (th) { var g = gls(th); return isFinite(g.ll) ? -g.ll : 1e10; }, best.x, 3000);
    var G = gls(best.x), mu = G.mu, C = G.C, ex = function (x) { return 1 / (1 + Math.exp(-x)); };
    var se1 = Math.sqrt(C[0][0]), se2 = Math.sqrt(C[1][1]);
    var lDOR = mu[0] + mu[1], seD = Math.sqrt(C[0][0] + C[1][1] + 2 * C[0][1]);
    // log LR+ = log(sens) - log(1 - spec); delta method on the logit scale
    var sens = ex(mu[0]), spec = ex(mu[1]);
    var gP = [1 - sens, spec], vP = gP[0] * gP[0] * C[0][0] + gP[1] * gP[1] * C[1][1] + 2 * gP[0] * gP[1] * C[0][1], lP = Math.log(sens / (1 - spec));
    var gN = [-sens, -(1 - spec)], vN = gN[0] * gN[0] * C[0][0] + gN[1] * gN[1] * C[1][1] + 2 * gN[0] * gN[1] * C[0][1], lN = Math.log((1 - sens) / spec);
    // SROC (Rutter-Gatsonis parametrisation derived from the bivariate fit) over logit(FPR)
    var sA = G.t1, sB = G.t2, beta = Math.log(sB / sA), Lambda = Math.sqrt(sB / sA) * mu[0] + Math.sqrt(sA / sB) * mu[1];
    var fprs = data.map(function (d) { return 1 - d.spec; }), fmin = Math.max(0.001, Math.min.apply(null, fprs)), fmax = Math.min(0.999, Math.max.apply(null, fprs)), curve = [];
    for (var s = 0; s <= 60; s++) { var f = fmin + (fmax - fmin) * s / 60, lf = Math.log(f / (1 - f)); curve.push([f, ex(Lambda * Math.exp(-beta / 2) + Math.exp(-beta) * lf)]); }
    function region(Cm) {
      var c2 = Math.sqrt(qchisq(level, 2)), a = Cm[0][0], b = Cm[0][1], d = Cm[1][1], l11 = Math.sqrt(a), l21 = b / l11, l22 = Math.sqrt(Math.max(1e-12, d - l21 * l21)), pts = [];
      for (var t = 0; t <= 72; t++) { var th = 2 * Math.PI * t / 72, u = Math.cos(th) * c2, w = Math.sin(th) * c2; var A = mu[0] + l11 * u, B = mu[1] + l21 * u + l22 * w; pts.push([1 - ex(B), ex(A)]); }
      return pts;
    }
    var Sig = [[G.t1 * G.t1, G.rho * G.t1 * G.t2], [G.rho * G.t1 * G.t2, G.t2 * G.t2]];
    return {
      k: k, studies: data, logLik: G.ll,
      mu: mu, vcov: C, tau2: [G.t1 * G.t1, G.t2 * G.t2], rho: G.rho,
      sens: { est: sens, lo: ex(mu[0] - zc * se1), hi: ex(mu[0] + zc * se1) },
      spec: { est: spec, lo: ex(mu[1] - zc * se2), hi: ex(mu[1] + zc * se2) },
      dor: { est: Math.exp(lDOR), lo: Math.exp(lDOR - zc * seD), hi: Math.exp(lDOR + zc * seD) },
      lrp: { est: Math.exp(lP), lo: Math.exp(lP - zc * Math.sqrt(vP)), hi: Math.exp(lP + zc * Math.sqrt(vP)) },
      lrn: { est: Math.exp(lN), lo: Math.exp(lN - zc * Math.sqrt(vN)), hi: Math.exp(lN + zc * Math.sqrt(vN)) },
      sroc: { beta: beta, Lambda: Lambda, curve: curve }, confRegion: region(C), predRegion: region([[C[0][0] + Sig[0][0], C[0][1] + Sig[0][1]], [C[1][0] + Sig[1][0], C[1][1] + Sig[1][1]]])
    };
  };
  function nelderMead(f, x0, maxIt) {
    var n = x0.length, pts = [x0.slice()], i, j;
    for (i = 0; i < n; i++) { var p = x0.slice(); p[i] += Math.abs(p[i]) > 0.1 ? 0.1 * p[i] : 0.25; pts.push(p); }
    var vals = pts.map(f);
    for (var it = 0; it < maxIt; it++) {
      var ord = vals.map(function (_, k) { return k; }).sort(function (a, b) { return vals[a] - vals[b]; });
      pts = ord.map(function (k) { return pts[k]; }); vals = ord.map(function (k) { return vals[k]; });
      if (Math.abs(vals[n] - vals[0]) < 1e-14 * (Math.abs(vals[0]) + 1e-14)) break;
      var c = new Array(n).fill(0); for (i = 0; i < n; i++) for (j = 0; j < n; j++) c[j] += pts[i][j] / n;
      var xr = c.map(function (cj, k) { return cj + (cj - pts[n][k]); }), fr = f(xr);
      if (fr < vals[0]) { var xe = c.map(function (cj, k) { return cj + 2 * (cj - pts[n][k]); }), fe = f(xe); if (fe < fr) { pts[n] = xe; vals[n] = fe; } else { pts[n] = xr; vals[n] = fr; } }
      else if (fr < vals[n - 1]) { pts[n] = xr; vals[n] = fr; }
      else {
        var xc = fr < vals[n] ? c.map(function (cj, k) { return cj + 0.5 * (xr[k] - cj); }) : c.map(function (cj, k) { return cj + 0.5 * (pts[n][k] - cj); }), fc = f(xc);
        if (fc < Math.min(fr, vals[n])) { pts[n] = xc; vals[n] = fc; }
        else { for (i = 1; i <= n; i++) { pts[i] = pts[i].map(function (x, k) { return pts[0][k] + 0.5 * (x - pts[0][k]); }); vals[i] = f(pts[i]); } }
      }
    }
    var b = 0; for (i = 1; i <= n; i++) if (vals[i] < vals[b]) b = i;
    return { x: pts[b], f: vals[b] };
  }
  ME.nelderMead = nelderMead;

  // ================================================================== network meta-analysis (graph theory, Rucker 2012)
  // contrasts: [{ study, t1, t2, TE, seTE }] (TE = effect of t1 versus t2). opts: { reference, smallBetter, level, random }
  ME.nma = function (contrasts, opts) {
    opts = opts || {}; var level = opts.level || 0.95, zc = crit(level);
    var trts = []; contrasts.forEach(function (c) { [c.t1, c.t2].forEach(function (t) { if (trts.indexOf(String(t)) < 0) trts.push(String(t)); }); });
    trts.sort(); var n = trts.length, ti = {}; trts.forEach(function (t, i) { ti[t] = i; });
    var studies = {}, sorder = [];
    contrasts.forEach(function (c) { if (!studies[c.study]) { studies[c.study] = []; sorder.push(c.study); } studies[c.study].push({ a: ti[String(c.t1)], b: ti[String(c.t2)], TE: num(c.TE), se: num(c.seTE) }); });
    // connectivity
    var adj = trts.map(function () { return []; }); contrasts.forEach(function (c) { adj[ti[c.t1]].push(ti[c.t2]); adj[ti[c.t2]].push(ti[c.t1]); });
    var seen = [0], stack = [0]; while (stack.length) { var x = stack.pop(); adj[x].forEach(function (y) { if (seen.indexOf(y) < 0) { seen.push(y); stack.push(y); } }); }
    if (seen.length < n) throw new Error('NOT_CONNECTED');
    function arms(list) { var a = []; list.forEach(function (c) { if (a.indexOf(c.a) < 0) a.push(c.a); if (a.indexOf(c.b) < 0) a.push(c.b); }); return a; }
    // reduced weights of a (multi-arm) study, from the pairwise variances (Rucker 2012)
    function studyWeights(list, tau2) {
      var A = arms(list), m = A.length, R = zeros(m, m);
      list.forEach(function (c) { var i = A.indexOf(c.a), j = A.indexOf(c.b); R[i][j] = R[j][i] = c.se * c.se + tau2; });
      if (m === 2) return list.map(function (c) { return 1 / (c.se * c.se + tau2); });
      var Pc = zeros(m, m); for (var i = 0; i < m; i++) for (var j = 0; j < m; j++) Pc[i][j] = (i === j ? 1 : 0) - 1 / m;
      var Lm = mul(mul(Pc, R), Pc).map(function (r) { return r.map(function (z) { return -0.5 * z; }); });
      var J = zeros(m, m).map(function (r) { return r.map(function () { return 1 / m; }); });
      var Lp = inv(Lm.map(function (r, i) { return r.map(function (z, j) { return z + J[i][j]; }); })).map(function (r, i) { return r.map(function (z, j) { return z - J[i][j]; }); });
      return list.map(function (c) { return -Lp[A.indexOf(c.a)][A.indexOf(c.b)]; });
    }
    function fitNet(tau2) {
      var rows = [], w = [], te = [];
      sorder.forEach(function (s) { var list = studies[s], sw = studyWeights(list, tau2); list.forEach(function (c, j) { var r = new Array(n).fill(0); r[c.a] = 1; r[c.b] = -1; rows.push(r); w.push(sw[j]); te.push(c.TE); }); });
      var BtW = T(rows).map(function (r) { return r.map(function (z, i) { return z * w[i]; }); }), Lap = mul(BtW, rows);
      var J = zeros(n, n).map(function (r) { return r.map(function () { return 1 / n; }); });
      var Lp = inv(Lap.map(function (r, i) { return r.map(function (z, j) { return z + J[i][j]; }); })).map(function (r, i) { return r.map(function (z, j) { return z - J[i][j]; }); });
      var d = mul(Lp, mul(BtW, te.map(function (z) { return [z]; }))).map(function (r) { return r[0]; });
      var fitted = rows.map(function (r) { return sum(r.map(function (z, i) { return z * d[i]; })); }), Q = sum(te.map(function (z, i) { return w[i] * (z - fitted[i]) * (z - fitted[i]); }));
      return { d: d, Lp: Lp, Q: Q, B: rows, w: w, te: te };
    }
    var fe = fitNet(0), m = fe.te.length, dfQ = sum(sorder.map(function (s) { return arms(studies[s]).length - 1; })) - (n - 1);
    // generalised DerSimonian-Laird tau2 (Jackson 2013): E[Q] = df + tau2 * tr((I - H) U W); U from the arm structure (tau2/2 per shared arm)
    var tau2 = 0;
    if (dfQ > 0) {
      var B = fe.B, W = fe.w, H = mul(mul(B, fe.Lp), T(B).map(function (r) { return r.map(function (z, i) { return z * W[i]; }); }));
      var U = zeros(m, m), off = 0;
      sorder.forEach(function (s) { var L = studies[s].length; for (var i = 0; i < L; i++) for (var j = 0; j < L; j++) U[off + i][off + j] = 0.5 * sum(B[off + i].map(function (z, q) { return z * B[off + j][q]; })); off += L; });
      var IH = H.map(function (r, i) { return r.map(function (z, j) { return (i === j ? 1 : 0) - z; }); }), M2 = mul(mul(IH, U), W.map(function (wi, i) { var r = new Array(m).fill(0); r[i] = wi; return r; }));
      var tr = 0; for (var q = 0; q < m; q++) tr += M2[q][q];
      tau2 = Math.max(0, (fe.Q - dfQ) / tr);
    }
    var re = fitNet(tau2);
    // design decomposition: heterogeneity within designs, inconsistency between designs
    var designs = {}; sorder.forEach(function (s) { var key = arms(studies[s]).map(function (a) { return trts[a]; }).sort().join(':'); (designs[key] = designs[key] || []).push(s); });
    var Qhet = 0, dfHet = 0;
    if (!opts._inner) Object.keys(designs).forEach(function (key) {
      var ss = designs[key]; if (ss.length < 2) return;
      var sub = []; ss.forEach(function (s) { studies[s].forEach(function (c) { sub.push({ study: s, t1: trts[c.a], t2: trts[c.b], TE: c.TE, seTE: c.se }); }); });
      var f = ME.nma(sub, { level: level, _inner: true }); Qhet += f.Q; dfHet += f.df;
    });
    function league(fit) {
      var L = []; for (var i = 0; i < n; i++) { L.push([]); for (var j = 0; j < n; j++) { var e = fit.d[i] - fit.d[j], s = Math.sqrt(Math.max(0, fit.Lp[i][i] + fit.Lp[j][j] - 2 * fit.Lp[i][j])); L[i].push({ est: e, se: s, lo: e - zc * s, hi: e + zc * s, p: i === j ? 1 : p2z(e / s) }); } }
      return L;
    }
    var LF = league(fe), LR = league(re);
    function pscores(Lg) {
      return trts.map(function (_, i) {
        var s = 0; for (var j = 0; j < n; j++) if (j !== i) { var c = Lg[i][j], z = c.est / c.se; s += opts.smallBetter === false ? pnorm(z) : 1 - pnorm(z); }
        return n > 1 ? s / (n - 1) : NaN;
      });
    }
    var res = { treatments: trts, k: sorder.length, m: m, Q: fe.Q, df: dfQ, p: dfQ > 0 ? pchisqUpper(fe.Q, dfQ) : NaN, tau2: tau2, I2: dfQ > 0 && fe.Q > dfQ ? (fe.Q - dfQ) / fe.Q : 0,
      Qhet: Qhet, dfHet: dfHet, pHet: dfHet > 0 ? pchisqUpper(Qhet, dfHet) : NaN, Qinc: fe.Q - Qhet, dfInc: dfQ - dfHet, pInc: dfQ - dfHet > 0 ? pchisqUpper(fe.Q - Qhet, dfQ - dfHet) : NaN,
      fixed: { league: LF, pscore: pscores(LF) }, random: { league: LR, pscore: pscores(LR) }, designs: Object.keys(designs) };
    if (opts._inner) return res;
    // direct evidence per comparison (pairwise inverse variance) for the network graph
    var edges = {}; sorder.forEach(function (s) { studies[s].forEach(function (c) { var a = Math.min(c.a, c.b), b = Math.max(c.a, c.b), key = a + '-' + b; (edges[key] = edges[key] || { a: a, b: b, studies: {} }).studies[s] = 1; }); });
    res.edges = Object.keys(edges).map(function (key) { var e = edges[key]; return { t1: trts[e.a], t2: trts[e.b], k: Object.keys(e.studies).length }; });
    return res;
  };
  // Arm-level data to pairwise contrasts (all pairs within each study). arms: [{ study, treatment, e, n } or { m, sd, n }]
  ME.armsToContrasts = function (arms, measure, opts) {
    var by = {}, order = [];
    arms.forEach(function (a) { if (!by[a.study]) { by[a.study] = []; order.push(a.study); } by[a.study].push(a); });
    var out = [], M = MEASURES[measure];
    order.forEach(function (s) {
      var list = by[s];
      for (var i = 0; i < list.length; i++) for (var j = i + 1; j < list.length; j++) {
        var A = list[i], B = list[j], row = M.type === 'binary' ? { e1: A.e, n1: A.n, e2: B.e, n2: B.n } : { m1: A.m, sd1: A.sd, n1: A.n, m2: B.m, sd2: B.sd, n2: B.n };
        var es = ME.effect([row], measure, opts)[0];
        if (es.ok) out.push({ study: s, t1: String(A.treatment), t2: String(B.treatment), TE: es.yi, seTE: Math.sqrt(es.vi) });
      }
    });
    return out;
  };

  // ================================================================== data converters for extraction
  ME.convert = {
    // Wan et al. (2014): median and IQR (q1, q3) or range (min, max) to mean and SD
    fromMedianIQR: function (q1, med, q3, n) { var z = qnorm((0.75 * n - 0.125) / (n + 0.25)); return { mean: (q1 + med + q3) / 3, sd: (q3 - q1) / (2 * z) }; },
    fromMedianRange: function (mn, med, mx, n) { var z = qnorm((n - 0.375) / (n + 0.25)); return { mean: (mn + 2 * med + mx) / 4, sd: (mx - mn) / (2 * z) }; },
    sdFromSE: function (se, n) { return se * Math.sqrt(n); },
    sdFromCI: function (lo, hi, n, level) { var c = n < 60 ? qt(1 - (1 - (level || 0.95)) / 2, n - 1) : crit(level || 0.95); return Math.sqrt(n) * (hi - lo) / (2 * c); },
    seFromCI: function (lo, hi, ratio, level) { if (ratio) { lo = Math.log(lo); hi = Math.log(hi); } return (hi - lo) / (2 * crit(level || 0.95)); },
    seFromP: function (est, p, ratio) { if (ratio) est = Math.log(est); return Math.abs(est / qnorm(1 - p / 2)); },
    // combine two groups into one (Cochrane Handbook 6.5.2.10)
    combineGroups: function (n1, m1, s1, n2, m2, s2) { var n = n1 + n2, m = (n1 * m1 + n2 * m2) / n; return { n: n, mean: m, sd: Math.sqrt(((n1 - 1) * s1 * s1 + (n2 - 1) * s2 * s2 + n1 * n2 / n * (m1 - m2) * (m1 - m2)) / (n - 1)) }; }
  };

  // ================================================================== GRADE helpers: absolute effects per 1000
  ME.absolute = function (measure, est, lo, hi, controlRisk) {
    function conv(x) {
      if (measure === 'RR') return controlRisk * x;
      if (measure === 'OR' || measure === 'PETO') return controlRisk * x / (1 - controlRisk + controlRisk * x);
      if (measure === 'HR') return 1 - Math.pow(1 - controlRisk, x);
      if (measure === 'RD') return controlRisk + x;
      return NaN;
    }
    var c = conv(est), a = conv(lo), b = conv(hi);
    return { control: 1000 * controlRisk, intervention: 1000 * c, diff: 1000 * (c - controlRisk), diffLo: 1000 * (Math.min(a, b) - controlRisk), diffHi: 1000 * (Math.max(a, b) - controlRisk) };
  };

  return ME;
});
