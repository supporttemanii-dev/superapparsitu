// ARsitu Meta engine against reference values (meta/test/make_reference_meta.py: SciPy, statsmodels, PyMARE, NumPy)
// and against published metafor results for the BCG vaccine trials.
const test = require('node:test');
const assert = require('node:assert');
const ME = require('../js/engine.js');
const REF = require('./reference_meta.json');

let worst = 0;
function close(a, b, tol, what) {
  const d = Math.abs(a - b) / Math.max(1, Math.abs(b));
  worst = Math.max(worst, d);
  assert.ok(d <= (tol || 1e-8), (what || '') + ': ' + a + ' vs ' + b + ' (rel ' + d.toExponential(2) + ')');
}
function arr(a, b, tol, what) { assert.strictEqual(a.length, b.length, what); a.forEach((x, i) => close(x, b[i], tol, what + '[' + i + ']')); }

test('distributions match SciPy', () => {
  for (const [name, args, v] of REF.dist) close(ME.dist[name](...args), v, 1e-9, name + '(' + args + ')');
});

test('BCG vaccine trials: effect sizes, all tau2 estimators, Hartung-Knapp, Q-profile, Mantel-Haenszel', () => {
  const rows = REF.bcg.rows;
  for (const m of ['OR', 'RR', 'RD']) {
    const es = ME.effect(rows, m);
    arr(es.map(e => e.yi), REF.bcg[m].yi, 1e-12, m + ' yi'); arr(es.map(e => e.vi), REF.bcg[m].vi, 1e-12, m + ' vi');
  }
  const es = ME.effect(rows, 'RR'), y = es.map(e => e.yi), v = es.map(e => e.vi), P = REF.bcg.pool;
  for (const m of ['FE', 'DL', 'PM', 'REML', 'ML']) {
    const r = ME.pool(y, v, { method: m });
    close(r.est, P[m].est, 1e-6, m + ' est'); close(r.se, P[m].se, 1e-6, m + ' se');
    if (P[m].tau2 !== undefined) close(r.tau2, P[m].tau2, 1e-6, m + ' tau2');
    if (m === 'FE') close(r.Q, P.FE.Q, 1e-10, 'Q');
  }
  const reml = ME.pool(y, v, { method: 'REML' });
  close(reml.I2, P.REML.I2, 1e-6, 'I2'); arr(reml.pi, P.REML.pi, 1e-6, 'PI'); arr(reml.tau2ci, P.tau2ci, 1e-6, 'tau2 CI');
  // published metafor output for rma(measure = "RR", data = dat.bcg): -0.7145 (SE 0.1798), tau2 0.3132, I2 92.22%, Q 152.2330
  assert.strictEqual(reml.est.toFixed(4), '-0.7145'); assert.strictEqual(reml.se.toFixed(4), '0.1798');
  assert.strictEqual(reml.tau2.toFixed(4), '0.3132'); assert.strictEqual((reml.I2 * 100).toFixed(2), '92.22'); assert.strictEqual(reml.Q.toFixed(4), '152.2330');
  const hk = ME.pool(y, v, { method: 'REML', hksj: true });
  close(hk.se, P.HKSJ.se, 1e-6, 'HKSJ se'); close(hk.lo, P.HKSJ.lo, 1e-6, 'HKSJ lo'); close(hk.hi, P.HKSJ.hi, 1e-6, 'HKSJ hi'); close(hk.p, P.HKSJ.p, 1e-6, 'HKSJ p');
  for (const m of ['OR', 'RR', 'RD']) { const r = ME.mh(rows, m); close(r.est, REF.bcg.mh[m].est, 1e-9, 'MH ' + m); close(r.se, REF.bcg.mh[m].se, 1e-9, 'MH se ' + m); }
});

test('continuous outcomes: MD and Hedges g, subgroups, meta-regression, Egger, Begg, leave-one-out', () => {
  const C = REF.cont, rows = C.rows;
  for (const m of ['MD', 'SMD']) {
    const es = ME.effect(rows, m); arr(es.map(e => e.yi), C[m].yi, 1e-10, m + ' yi'); arr(es.map(e => e.vi), C[m].vi, 1e-10, m + ' vi');
    const y = es.map(e => e.yi), v = es.map(e => e.vi);
    for (const meth of ['DL', 'PM', 'REML', 'ML']) { const r = ME.pool(y, v, { method: meth }); close(r.est, C[m].pool[meth].est, 1e-6, m + meth); close(r.tau2, C[m].pool[meth].tau2, 1e-5, m + meth + ' tau2'); }
  }
  const studies = rows.map((r, i) => Object.assign({ id: 's' + i, label: 'S' + i }, r));
  const sg = ME.subgroups(studies, { measure: 'MD', method: 'REML' });
  for (const g of sg.groups) { close(g.res.random.est, C.subgroups.groups[g.group].est, 1e-6, 'subgroup ' + g.group); close(g.res.random.tau2, C.subgroups.groups[g.group].tau2, 1e-5, 'subgroup tau2'); }
  close(sg.testRandom.Q, C.subgroups.Q, 1e-5, 'Q between'); close(sg.testRandom.p, C.subgroups.p, 1e-5, 'p between');
  const es = ME.effect(rows, 'MD'), y = es.map(e => e.yi), v = es.map(e => e.vi);
  const X = rows.map(r => [1, r.dose]);
  const mr = ME.metareg(y, v, X, { method: 'REML' });
  close(mr.tau2, C.metareg.tau2, 1e-5, 'metareg tau2'); arr(mr.coefs.map(c => c.b), C.metareg.b, 1e-5, 'metareg b'); arr(mr.coefs.map(c => c.se), C.metareg.se, 1e-5, 'metareg se');
  close(mr.QE, C.metareg.QE, 1e-9, 'QE'); close(mr.QM, C.metareg.QM, 1e-5, 'QM');
  const kh = ME.metareg(y, v, X, { method: 'REML', knha: true }); arr(kh.coefs.map(c => c.se), C.metareg.seKH, 1e-5, 'KH se');
  const eg = ME.egger(y, v); close(eg.intercept, C.egger.intercept, 1e-9, 'Egger b0'); close(eg.se, C.egger.se, 1e-9, 'Egger se'); close(eg.p, C.egger.p, 1e-9, 'Egger p');
  const bg = ME.begg(y, v); close(bg.tau, C.begg.tau, 1e-12, 'Begg tau'); close(bg.p, C.begg.p, 1e-9, 'Begg p');
  arr(ME.leaveOneOut(y, v, { method: 'DL' }).map(r => r.est), C.loo, 1e-9, 'LOO');
});

test('trim-and-fill, proportions, correlations', () => {
  const T = REF.trimfill, tf = ME.trimfill(T.y, T.v, { method: 'FE' });
  assert.strictEqual(tf.k0, T.FE.k0); assert.strictEqual(tf.side, T.FE.side); close(tf.adjusted.est, T.FE.est, 1e-10, 'trimfill est');
  const P = REF.prop;
  for (const m of ['PFT', 'PLO']) { const es = ME.effect(P.rows, m); arr(es.map(e => e.yi), P[m].yi, 1e-12, m); arr(es.map(e => e.vi), P[m].vi, 1e-12, m + ' v'); }
  const pa = ME.analyse(P.rows.map((r, i) => Object.assign({ id: i }, r)), { measure: 'PFT', method: 'DL' });
  close(pa.random.est, P.PFT.DL, 1e-9, 'PFT DL'); close(ME.back('PFT', pa.random.est, pa.nHarm), P.PFT.back, 1e-9, 'PFT back');
  const ca = ME.analyse(REF.cor.rows.map((r, i) => Object.assign({ id: i }, r)), { measure: 'ZCOR', method: 'DL' });
  close(ca.random.est, REF.cor.DL, 1e-9, 'ZCOR'); close(ME.back('ZCOR', ca.random.est), REF.cor.back, 1e-9, 'r');
});

test('bivariate diagnostic accuracy model (REML) and network meta-analysis', () => {
  const D = REF.dta, r = ME.dta(D.rows);
  arr(r.mu, D.mu, 1e-4, 'dta mu'); arr(r.tau2, D.tau2, 1e-3, 'dta tau2'); close(r.rho, D.rho, 1e-3, 'dta rho');
  close(Math.sqrt(r.vcov[0][0]), D.se[0], 1e-4, 'dta se1'); close(r.sens.est, D.sens, 1e-5, 'sens'); close(r.spec.est, D.spec, 1e-5, 'spec'); close(r.dor.est, D.dor, 1e-3, 'DOR');
  assert.ok(r.sroc.curve.length > 10 && r.confRegion.length > 10);
  const N = REF.nma, con = ME.armsToContrasts(N.arms, 'OR');
  arr(con.map(c => c.TE), N.contrasts.map(c => c.TE), 1e-12, 'contrasts');
  const nm = ME.nma(con, { smallBetter: true });
  assert.deepStrictEqual(nm.treatments, N.treatments);
  close(nm.Q, N.Q, 1e-9, 'NMA Q'); assert.strictEqual(nm.df, N.df);
  for (let i = 0; i < N.treatments.length; i++) for (let j = 0; j < N.treatments.length; j++) { close(nm.fixed.league[i][j].est, N.league[i][j], 1e-9, 'league'); close(nm.fixed.league[i][j].se, N.se[i][j], 1e-9, 'league se'); }
  arr(nm.fixed.pscore, N.pscore, 1e-9, 'P-score');
  assert.ok(nm.Qhet + nm.Qinc - nm.Q < 1e-9 && nm.dfHet + nm.dfInc === nm.df);
});

test('network meta-analysis properties: two treatments equal pairwise IV; consistent triangle; disconnected network', () => {
  const pw = [{ study: 'a', t1: 'X', t2: 'Y', TE: 0.3, seTE: 0.2 }, { study: 'b', t1: 'X', t2: 'Y', TE: 0.1, seTE: 0.15 }, { study: 'c', t1: 'Y', t2: 'X', TE: -0.5, seTE: 0.3 }];
  const nm = ME.nma(pw), y = [0.3, 0.1, 0.5], v = [0.04, 0.0225, 0.09], fe = ME.pool(y, v, { method: 'FE' }), dl = ME.pool(y, v, { method: 'DL' });
  close(nm.fixed.league[0][1].est, fe.est, 1e-12, 'FE'); close(nm.fixed.league[0][1].se, fe.se, 1e-12, 'FE se'); close(nm.tau2, dl.tau2, 1e-10, 'tau2 = DL');
  const tri = ME.nma([{ study: 1, t1: 'A', t2: 'B', TE: 0.2, seTE: 0.1 }, { study: 2, t1: 'B', t2: 'C', TE: 0.3, seTE: 0.1 }, { study: 3, t1: 'A', t2: 'C', TE: 0.5, seTE: 0.1 }]);
  close(tri.Q, 0, 1e-12, 'consistent Q'); close(tri.fixed.league[0][2].est, 0.5, 1e-12, 'A vs C');
  assert.throws(() => ME.nma([{ study: 1, t1: 'A', t2: 'B', TE: 1, seTE: 1 }, { study: 2, t1: 'C', t2: 'D', TE: 1, seTE: 1 }]), /NOT_CONNECTED/);
});

test('converters, absolute effects, zero cells, worst relative difference', () => {
  const c = ME.convert.fromMedianIQR(10, 14, 20, 50); close(c.mean, 44 / 3, 1e-12, 'mean'); assert.ok(c.sd > 7 && c.sd < 8);
  close(ME.convert.sdFromSE(2, 25), 10, 1e-12, 'sd'); close(ME.convert.seFromCI(0.5, 2, true), Math.log(4) / (2 * 1.959963984540054), 1e-12, 'se');
  const a = ME.absolute('RR', 0.5, 0.25, 1, 0.2); close(a.diff, -100, 1e-9, 'per 1000');
  const z = ME.effect([{ e1: 0, n1: 10, e2: 0, n2: 12 }, { e1: 0, n1: 10, e2: 3, n2: 12 }], 'OR');
  assert.ok(!z[0].ok && z[0].note === 'double-zero' && z[1].ok && z[1].note === 'cc');
  console.log('# worst relative difference against references: ' + worst.toExponential(2));
});
