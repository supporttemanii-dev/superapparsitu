// Validation of the v4.4 engines (SEM, PLS-SEM, Stata-style advanced tests) against reference values computed in
// Python (semopy, statsmodels, linearmodels, pingouin, scikit-posthocs, scipy): see make_reference_sem.py.
// Documented convention differences are not compared: mixed-model fixed-effect SEs (the app uses the lme4/Stata
// conditional formula) and the IV first-stage F (the app uses N - k as in Stata; linearmodels uses N).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { loadHtmlScripts } = require('./load');
const P = loadHtmlScripts(['StatsCore.html', 'StatsAdv.html', 'Analyses.html', 'StatsSem.html', 'StatsAdv2.html']).PJS;
const REF = JSON.parse(fs.readFileSync(path.join(__dirname, 'reference_sem.json'), 'utf8'));
const A = P.adv2;

function csv(f) {
  const L = fs.readFileSync(path.join(__dirname, '..', 'contoh-data', f), 'utf8').trim().split('\n'), h = L[0].split(','), r = L.slice(1).map(l => l.split(',')), c = {};
  h.forEach((k, i) => { c[k] = r.map(x => (x[i] !== '' && !isNaN(+x[i])) ? +x[i] : x[i]); });
  return c;
}
const s = csv('contoh_sem.csv'), p = csv('contoh_panel.csv'), l = csv('contoh_lanjutan.csv');
function close(a, b, tol, label) {
  const arrA = [].concat(a), arrB = [].concat(b);
  assert.strictEqual(arrA.length, arrB.length, label + ': length');
  arrA.forEach((x, i) => { const d = Math.abs(x - arrB[i]) / Math.max(1, Math.abs(arrB[i])); assert.ok(d <= tol, `${label}[${i}]: ${x} vs ${arrB[i]} (rel diff ${d.toExponential(2)})`); });
}

test('CB-SEM: estimates, SEs, standardised paths and fit agree with semopy', () => {
  const m = P.sem.parse(REF.sem.model), r = P.sem.fit(m, { cols: s }, { mi: true });
  close(r.fit.chi2, REF.sem.chi2, 1e-4, 'chi2'); close(r.fit.df, REF.sem.df, 0, 'df'); close(r.fit.tli, REF.sem.tli, 1e-4, 'TLI');
  REF.sem.paths.forEach(([lhs, rhs, est, se, std]) => {
    const row = r.rows.find(x => x.kind === 'reg' && x.lhs === lhs && x.rhs === rhs);
    assert.ok(row, lhs + ' ~ ' + rhs); close(row.est, est, 1e-3, 'b ' + lhs + '~' + rhs); close(row.se, se, 1e-3, 'se ' + lhs + '~' + rhs); close(row.std, std, 1e-3, 'beta ' + lhs + '~' + rhs);
  });
  assert.ok(r.fit.cfi > 0.99 && r.fit.rmsea < 0.05 && r.reliability.length === 5 && r.mi.length > 0);
});

test('path analysis equals equation-by-equation OLS; defined indirect effect a*b', () => {
  const m = P.sem.parse(REF.path.model), r = P.sem.fit(m, { cols: s }, { nBoot: 50 });
  close(r.rows.find(x => x.lhs === 'berat_lahir' && x.rhs === 'kunjungan_anc').est, REF.path.b_anc, 1e-6, 'b anc');
  close(r.rows.find(x => x.lhs === 'kunjungan_anc' && x.rhs === 'jarak_km').est, REF.path.b_jarak, 1e-6, 'b jarak');
  close(r.rows.find(x => x.kind === 'resvar' && x.lhs === 'berat_lahir').est, REF.path.resvar_bbl, 1e-6, 'residual variance');
  close(r.defs[0].est, REF.path.ind, 1e-6, 'a*b'); assert.ok(r.boot && r.boot.n > 40 && r.defs[0].bootLo < r.defs[0].est && r.defs[0].bootHi > r.defs[0].est);
});

test('PLS-SEM: path coefficients, weights and loadings agree with an independent Lohmoeller implementation', () => {
  const m = P.sem.parse(REF.pls.model), r = P.sem.pls(m, { cols: s }, { nBoot: 30 });
  Object.entries(REF.pls.paths).forEach(([k, v]) => { const [a, b] = k.split('>'); close(r.core.paths[r.lvNames.indexOf(a)][r.lvNames.indexOf(b)], v, 1e-5, 'path ' + k); });
  Object.entries(REF.pls.weights).forEach(([k, w]) => close(r.core.W[r.lvNames.indexOf(k)], w, 1e-5, 'weights ' + k));
  Object.entries(REF.pls.loadings).forEach(([k, w]) => close(r.core.load[r.lvNames.indexOf(k)], w, 1e-5, 'loadings ' + k));
  assert.ok(r.boot.n === 30 && r.srmr > 0 && r.srmr < 0.1 && r.q2.every(q => q.q2 > 0));
});

test('OLS with HC1, HC3 and cluster SEs and regression diagnostics agree with statsmodels', () => {
  const X = s.berat_lahir.map((_, i) => [1, s.kunjungan_anc[i], s.pendapatan_jt[i], s.umur[i]]);
  close(A.ols(X, s.berat_lahir).b, REF.ols.b, 1e-9, 'b'); close(A.ols(X, s.berat_lahir).se, REF.ols.se, 1e-9, 'se');
  close(A.ols(X, s.berat_lahir, { vce: 'hc1' }).se, REF.ols.hc1, 1e-9, 'HC1'); close(A.ols(X, s.berat_lahir, { vce: 'hc3' }).se, REF.ols.hc3, 1e-9, 'HC3');
  close(A.ols(X, s.berat_lahir, { vce: 'cluster', cluster: s.pendidikan }).se, REF.ols.cluster, 1e-9, 'cluster');
  const d = A.regDiagnostics(X, s.berat_lahir, ['c', 'a', 'p', 'u']);
  close(d.vif.map(v => v.vif), REF.ols.vif, 1e-9, 'VIF'); close(d.bp.chi2, REF.ols.bp, 1e-9, 'BP'); close(d.bpAll.chi2, REF.ols.koenker, 1e-9, 'Koenker');
  close(d.white.chi2, REF.ols.white, 1e-9, 'White'); close(d.reset.F, REF.ols.reset, 1e-9, 'RESET'); close(d.dw, REF.ols.dw, 1e-9, 'DW');
});

test('studentized range, Tukey, Games-Howell and Dunn agree with scipy, pingouin and scikit-posthocs', () => {
  close([A.ptukey(3.5, 3, 20), A.ptukey(2.1, 5, 12)], REF.posthoc.ptukey, 1e-8, 'ptukey'); close(A.qtukey(0.95, 4, 30), REF.posthoc.qtukey, 1e-7, 'qtukey');
  const lv = ['Puskesmas', 'Klinik', 'Rumah Sakit'], g = lv.map(x => l.td_bulan6.filter((_, i) => l.fasilitas[i] === x));
  close(A.tukeyHSD(g, lv).map(x => x.p), REF.posthoc.tukey_p, 1e-3, 'Tukey p');
  close(A.gamesHowell(g, lv).map(x => x.p), REF.posthoc.gh_p, 1e-6, 'GH p'); close(A.gamesHowell(g, lv).map(x => x.df), REF.posthoc.gh_df, 1e-9, 'GH df');
  close(A.dunn(g, lv, 'none').map(x => x.p), REF.posthoc.dunn_p, 1e-9, 'Dunn p');
});

test('linear mixed models (REML, ML, random slope) agree with statsmodels MixedLM', () => {
  const X = p.cakupan_imunisasi.map((_, i) => [1, p.anggaran_jt[i], p.jumlah_kader[i], p.tahun[i] - 2019]);
  const r1 = A.mixed(X, p.cakupan_imunisasi, p.puskesmas, null, { method: 'reml' });
  close(r1.b, REF.mixed.b, 1e-4, 'b'); close(r1.vc.sdU, REF.mixed.sdU, 1e-3, 'sdU'); close(r1.vc.sdE, REF.mixed.sdE, 1e-4, 'sdE'); close(r1.logLik, REF.mixed.ll, 1e-6, 'logLik');
  const r2 = A.mixed(X, p.cakupan_imunisasi, p.puskesmas, null, { method: 'ml' }); close(r2.logLik, REF.mixed.llML, 1e-6, 'logLik ML'); close(r2.b, REF.mixed.bML, 1e-4, 'b ML');
  const r3 = A.mixed(X, p.cakupan_imunisasi, p.puskesmas, p.tahun.map(t => t - 2019), { method: 'reml' }); close(r3.logLik, REF.mixed.slope_ll, 1e-6, 'logLik slope'); close(r3.b, REF.mixed.slope_b, 1e-3, 'b slope');
});

test('panel FE, RE and F test agree with linearmodels', () => {
  const X = p.cakupan_imunisasi.map((_, i) => [p.anggaran_jt[i], p.jumlah_kader[i], p.rasio_dokter[i]]), r = A.panel(X, p.cakupan_imunisasi, p.puskesmas);
  close(r.fe.coefs.map(c => c.b), REF.panel.fe_b, 1e-9, 'FE b'); close(r.fe.coefs.map(c => c.se), REF.panel.fe_se, 1e-9, 'FE se'); close(r.fe.Fu, REF.panel.Fu, 1e-9, 'F u_i');
  close(r.re.coefs.map(c => c.b), REF.panel.re_b, 1e-6, 'RE b'); close(r.re.coefs.map(c => c.se), REF.panel.re_se, 1e-6, 'RE se'); assert.ok(r.hausman.chi2 > 0 && r.bpLM.chi2 > 0);
});

test('IV/2SLS, Wu-Hausman and Sargan agree with linearmodels', () => {
  const r = A.iv2sls(s.berat_lahir, s.pendapatan_jt.map((v, i) => [v, s.umur[i]]), s.kunjungan_anc.map(v => [v]), s.jarak_km.map(v => [v]), {});
  close(r.b, REF.iv.b, 1e-9, 'b'); close(r.coefs.map(c => c.se), REF.iv.se, 1e-9, 'se'); close(r.wuHausman.F, REF.iv.wh, 1e-9, 'Wu-Hausman');
  const r2 = A.iv2sls(s.berat_lahir, s.pendapatan_jt.map((v, i) => [v, s.umur[i]]), s.kunjungan_anc.map(v => [v]), s.jarak_km.map(v => [v, v * v]), { robust: true });
  close(r2.coefs.map(c => c.se), REF.iv.robust_se, 1e-9, 'robust se'); close(r2.sargan.chi2, REF.iv.sargan, 1e-9, 'Sargan');
});

test('quantile regression, Tobit and probit (with AME) agree with statsmodels and scipy', () => {
  const X = s.berat_lahir.map((_, i) => [1, s.kunjungan_anc[i], s.pendapatan_jt[i], s.umur[i]]);
  const q5 = A.quantreg(X, s.berat_lahir, 0.5), q25 = A.quantreg(X, s.berat_lahir, 0.25);
  close(q5.b, REF.qreg.b50, 1e-6, 'qreg b'); close(q5.coefs.map(c => c.se), REF.qreg.se50, 1e-6, 'qreg se'); close(q25.b, REF.qreg.b25, 1e-6, 'qreg25 b'); close(q25.coefs.map(c => c.se), REF.qreg.se25, 1e-6, 'qreg25 se'); close(q5.pseudoR2, REF.qreg.pr2, 1e-6, 'pseudo R2');
  const Xt = s.biaya_obat_rb.map((_, i) => [1, s.pendapatan_jt[i], s.umur[i], s.wilayah[i] === 'Kota' ? 1 : 0]), tb = A.tobit(Xt, s.biaya_obat_rb, 0, Infinity);
  close(tb.coefs.map(c => c.b), REF.tobit.b, 1e-4, 'tobit b'); close(tb.sigma, REF.tobit.sigma, 1e-5, 'tobit sigma'); close(tb.logLik, REF.tobit.ll, 1e-8, 'tobit logLik');
  const Xp = s.imunisasi_lengkap.map((_, i) => [1, s.kunjungan_anc[i], s.jarak_km[i], s.wilayah[i] === 'Kota' ? 1 : 0]), yp = s.imunisasi_lengkap.map(v => v === 'Ya' ? 1 : 0);
  const pr = A.probit(Xp, yp, [false, false, false, false]);
  close(pr.b, REF.probit.b, 1e-9, 'probit b'); close(pr.coefs.map(c => c.se), REF.probit.se, 1e-6, 'probit se'); close(pr.logLik, REF.probit.ll, 1e-10, 'probit logLik');
  close(pr.me.map(m => m.dydx), REF.probit.ame, 1e-9, 'AME'); close(pr.me.map(m => m.se), REF.probit.ame_se, 1e-5, 'AME se');
  close(A.probit(Xp, yp, [false, false, false, true]).me.map(m => m.dydx), REF.probit.ame_d, 1e-9, 'AME discrete');
});

test('normality battery, Cronbach alpha and propensity scores agree with scipy, statsmodels and pingouin', () => {
  ['berat_lahir', 'biaya_obat_rb'].forEach(v => {
    const r = A.normality(s[v]), ref = REF.norm[v];
    close([r.skewZ, r.kurtZ, r.k2, r.jb, r.ad, r.lillie], [ref.skewZ, ref.kurtZ, ref.k2, ref.jb, ref.ad, ref.lillie], 1e-7, v); close(r.sw, ref.sw, 1e-4, v + ' SW');
  });
  close(P.sem.cronbach(['SK1', 'SK2', 'SK3', 'SK4'].map(k => s[k])), REF.alpha, 1e-12, 'alpha');
  const T = l.kelompok.map(v => v === 'Intervensi' ? 1 : 0), X = l.umur.map((_, i) => [1, l.umur[i], l.imt[i], l.merokok[i] === 'Ya' ? 1 : 0]);
  const r = A.propensity(T, X, l.td_bulan6, { replace: true });
  close(r.ps.slice(0, 5), REF.psm.ps5, 1e-8, 'ps'); close(r.ipwAte.est, REF.psm.ate, 1e-9, 'IPW ATE'); close(r.match.att, REF.psm.att, 1e-9, 'NN ATT');
});
