#!/usr/bin/env python3
"""Reference values for ARsitu Stats v4.4 (SEM, PLS-SEM and the Stata-style advanced tests).

Writes test/reference_sem.json, which test/stats-sem.test.js compares with the app's engines.
Requires: pip install numpy pandas scipy statsmodels semopy linearmodels pingouin scikit-posthocs
Run from modules/stats:  python3 test/make_reference_sem.py
"""
import json, os, warnings
import numpy as np, pandas as pd
from scipy import stats
import statsmodels.api as sm, statsmodels.formula.api as smf
from statsmodels.stats.diagnostic import het_breuschpagan, het_white, lilliefors
from statsmodels.stats.outliers_influence import variance_inflation_factor
from statsmodels.stats.stattools import durbin_watson
from scipy.stats import studentized_range
from scipy.optimize import minimize
import semopy, pingouin as pg, scikit_posthocs as sp
from linearmodels.panel import PanelOLS, RandomEffects
from linearmodels.iv import IV2SLS
warnings.filterwarnings('ignore')
HERE = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(HERE, '..', 'contoh-data')
s = pd.read_csv(os.path.join(D, 'contoh_sem.csv')); p = pd.read_csv(os.path.join(D, 'contoh_panel.csv')); l = pd.read_csv(os.path.join(D, 'contoh_lanjutan.csv'))
R = {}
L = lambda x: [float(v) for v in np.atleast_1d(x)]

# ---- CB-SEM (semopy, ML estimates are identical for MLW) ----
MEAS = 'PG =~ PG1 + PG2 + PG3\nSK =~ SK1 + SK2 + SK3 + SK4\nNS =~ NS1 + NS2 + NS3\nNI =~ NI1 + NI2 + NI3\nPR =~ PR1 + PR2 + PR3'
SEM = MEAS + '\nSK ~ PG\nNI ~ PG + SK + NS\nPR ~ NI + SK'
m = semopy.Model(SEM + '\nPG ~~ NS'); m.fit(s, obj='MLW'); ins = m.inspect(std_est=True); st = semopy.calc_stats(m).T['Value']
reg = ins[ins.op == '~']
R['sem'] = {'model': SEM, 'chi2': float(st['chi2']), 'df': float(st['DoF']), 'tli': float(st['TLI']),
            'paths': [[r.lval, r.rval, float(r.Estimate), float(r['Std. Err']), float(r['Est. Std'])] for _, r in reg.iterrows() if r.rval in ('PG', 'SK', 'NS', 'NI') and r.lval in ('SK', 'NI', 'PR')]}
# ---- path analysis: recursive model, ML = equation-by-equation OLS ----
pa = smf.ols('berat_lahir ~ kunjungan_anc + pendapatan_jt + umur', s).fit(); pb = smf.ols('kunjungan_anc ~ jarak_km + pendapatan_jt', s).fit()
R['path'] = {'model': 'kunjungan_anc ~ a*jarak_km + pendapatan_jt\nberat_lahir ~ b*kunjungan_anc + pendapatan_jt + umur\nind := a*b',
             'b_anc': float(pa.params['kunjungan_anc']), 'b_jarak': float(pb.params['jarak_km']), 'ind': float(pa.params['kunjungan_anc'] * pb.params['jarak_km']),
             'resvar_bbl': float(pa.ssr / len(s))}
# ---- PLS-SEM: Lohmoeller path weighting, mode A, standardised data (independent NumPy implementation) ----
blocks = {'PG': ['PG1', 'PG2', 'PG3'], 'SK': ['SK1', 'SK2', 'SK3', 'SK4'], 'NS': ['NS1', 'NS2', 'NS3'], 'NI': ['NI1', 'NI2', 'NI3'], 'PR': ['PR1', 'PR2', 'PR3']}
lvs = list(blocks); preds = {'SK': ['PG'], 'NI': ['PG', 'SK', 'NS'], 'PR': ['NI', 'SK']}; succ = {k: [t for t, pp in preds.items() if k in pp] for k in lvs}
X = {k: ((s[blocks[k]] - s[blocks[k]].mean()) / s[blocks[k]].std()).values for k in lvs}; W = {k: np.ones(len(blocks[k])) for k in lvs}
def scores():
    Y = {}
    for k in lvs: y = X[k] @ W[k]; sd = y.std(ddof=1); W[k] = W[k] / sd; Y[k] = y / sd
    return Y
Y = scores()
for it in range(300):
    Z = {}
    for k in lvs:
        z = np.zeros(len(s))
        if k in preds: A = np.column_stack([Y[q] for q in preds[k]]); z += A @ np.linalg.lstsq(A, Y[k], rcond=None)[0]
        for q in succ[k]: z += np.corrcoef(Y[k], Y[q])[0, 1] * Y[q]
        Z[k] = (z - z.mean()) / z.std(ddof=1)
    old = {k: W[k].copy() for k in lvs}
    for k in lvs: W[k] = X[k].T @ Z[k] / (len(s) - 1)
    Y = scores()
    if sum(np.abs(W[k] - old[k]).sum() for k in lvs) < 1e-7: break
paths = {}
for k, pp in preds.items():
    A = np.column_stack([Y[q] for q in pp]); b = np.linalg.lstsq(A, Y[k], rcond=None)[0]
    for q, v in zip(pp, b): paths[q + '>' + k] = float(v)
R['pls'] = {'model': SEM, 'paths': paths, 'weights': {k: L(W[k]) for k in lvs}, 'loadings': {k: [float(np.corrcoef(X[k][:, j], Y[k])[0, 1]) for j in range(len(blocks[k]))] for k in lvs}}
# ---- OLS, robust and cluster SEs, diagnostics ----
Xo = sm.add_constant(s[['kunjungan_anc', 'pendapatan_jt', 'umur']]); y = s.berat_lahir; mo = sm.OLS(y, Xo).fit(); e = mo.resid
fz = (mo.fittedvalues - mo.fittedvalues.mean()) / mo.fittedvalues.std(); Xr = Xo.copy(); Xr['z2'] = fz ** 2; Xr['z3'] = fz ** 3; Xr['z4'] = fz ** 4; mr = sm.OLS(y, Xr).fit()
aux = sm.OLS(e ** 2 / (e ** 2).mean(), sm.add_constant(mo.fittedvalues)).fit()
R['ols'] = {'b': L(mo.params), 'se': L(mo.bse), 'hc1': L(sm.OLS(y, Xo).fit(cov_type='HC1').bse), 'hc3': L(sm.OLS(y, Xo).fit(cov_type='HC3').bse),
            'cluster': L(sm.OLS(y, Xo).fit(cov_type='cluster', cov_kwds={'groups': pd.factorize(s.pendidikan)[0]}).bse),
            'vif': [float(variance_inflation_factor(Xo.values, i)) for i in range(1, 4)], 'bp': float(aux.ess / 2), 'koenker': float(het_breuschpagan(e, Xo)[0]),
            'white': float(het_white(e, Xo)[0]), 'reset': float(((mo.ssr - mr.ssr) / 3) / (mr.ssr / mr.df_resid)), 'dw': float(durbin_watson(e))}
# ---- post-hoc ----
lv = ['Puskesmas', 'Klinik', 'Rumah Sakit']; dd = l[l.fasilitas.isin(lv)]
def find(df, a, b, col, pa_='A', pb_='B'):
    r = df[(df[pa_] == a) & (df[pb_] == b)]
    return float(r[col].values[0]) if len(r) else float(df[(df[pa_] == b) & (df[pb_] == a)][col].values[0])
pairs = [(lv[0], lv[1]), (lv[0], lv[2]), (lv[1], lv[2])]
tk = pg.pairwise_tukey(dd, dv='td_bulan6', between='fasilitas'); pt = [c for c in tk.columns if 'tukey' in c][0]; gh = pg.pairwise_gameshowell(dd, dv='td_bulan6', between='fasilitas')
dn = sp.posthoc_dunn(dd, val_col='td_bulan6', group_col='fasilitas', p_adjust=None)
R['posthoc'] = {'tukey_p': [find(tk, a, b, pt) for a, b in pairs], 'gh_p': [find(gh, a, b, 'pval') for a, b in pairs], 'gh_df': [find(gh, a, b, 'df') for a, b in pairs], 'dunn_p': [float(dn.loc[a, b]) for a, b in pairs],
                'ptukey': [float(studentized_range.cdf(3.5, 3, 20)), float(studentized_range.cdf(2.1, 5, 12))], 'qtukey': float(studentized_range.ppf(0.95, 4, 30))}
# ---- mixed model (REML and ML) ----
p['t'] = p.tahun - 2019
mr1 = smf.mixedlm('cakupan_imunisasi ~ anggaran_jt + jumlah_kader + t', p, groups=p.puskesmas).fit(reml=True)
mr2 = smf.mixedlm('cakupan_imunisasi ~ anggaran_jt + jumlah_kader + t', p, groups=p.puskesmas).fit(reml=False)
mr3 = smf.mixedlm('cakupan_imunisasi ~ anggaran_jt + jumlah_kader + t', p, groups=p.puskesmas, re_formula='~t').fit(reml=True, method='nm', maxiter=5000)
R['mixed'] = {'b': L(mr1.fe_params), 'sdU': float(np.sqrt(mr1.cov_re.values[0, 0])), 'sdE': float(np.sqrt(mr1.scale)), 'll': float(mr1.llf), 'llML': float(mr2.llf), 'bML': L(mr2.fe_params),
              'slope_ll': float(mr3.llf), 'slope_b': L(mr3.fe_params)}
# ---- panel ----
pi = p.set_index(['puskesmas', 'tahun']); xs = ['anggaran_jt', 'jumlah_kader', 'rasio_dokter']
fe = PanelOLS(pi.cakupan_imunisasi, pi[xs], entity_effects=True).fit(); re = RandomEffects(pi.cakupan_imunisasi, sm.add_constant(pi[xs])).fit()
R['panel'] = {'fe_b': L(fe.params), 'fe_se': L(fe.std_errors), 'Fu': float(fe.f_pooled.stat), 're_b': L(re.params), 're_se': L(re.std_errors)}
# ---- IV ----
iv = IV2SLS(s.berat_lahir, sm.add_constant(s[['pendapatan_jt', 'umur']]), s[['kunjungan_anc']], s[['jarak_km']]).fit(cov_type='unadjusted')
s['j2'] = s.jarak_km ** 2; iv2 = IV2SLS(s.berat_lahir, sm.add_constant(s[['pendapatan_jt', 'umur']]), s[['kunjungan_anc']], s[['jarak_km', 'j2']]).fit(cov_type='robust')
R['iv'] = {'b': L(iv.params), 'se': L(iv.std_errors), 'wh': float(iv.wu_hausman().stat), 'robust_se': L(iv2.std_errors), 'sargan': float(iv2.sargan.stat)}
# ---- quantile regression ----
q5 = sm.QuantReg(y, Xo).fit(q=0.5); q25 = sm.QuantReg(y, Xo).fit(q=0.25)
R['qreg'] = {'b50': L(q5.params), 'se50': L(q5.bse), 'b25': L(q25.params), 'se25': L(q25.bse), 'pr2': float(q5.prsquared)}
# ---- Tobit (direct ML) ----
Xt = sm.add_constant(np.column_stack([s.pendapatan_jt, s.umur, (s.wilayah == 'Kota').astype(float)])); yt = s.biaya_obat_rb.values; cens = yt <= 0
def nll(par):
    b, ls = par[:-1], par[-1]; sg = np.exp(ls); xb = Xt @ b
    return -(stats.norm.logcdf((0 - xb[cens]) / sg).sum() + (stats.norm.logpdf((yt[~cens] - xb[~cens]) / sg) - ls).sum())
rt = minimize(nll, np.r_[np.linalg.lstsq(Xt, yt, rcond=None)[0], np.log(yt.std())], method='BFGS', options={'gtol': 1e-9})
R['tobit'] = {'b': L(rt.x[:-1]), 'sigma': float(np.exp(rt.x[-1])), 'll': float(-rt.fun)}
# ---- probit and AME ----
Xp = sm.add_constant(np.column_stack([s.kunjungan_anc, s.jarak_km, (s.wilayah == 'Kota').astype(float)])); yp = (s.imunisasi_lengkap == 'Ya').astype(float)
pm = sm.Probit(yp, Xp).fit(disp=0); mg = pm.get_margeff(at='overall'); mgd = pm.get_margeff(at='overall', dummy=True)
R['probit'] = {'b': L(pm.params), 'se': L(pm.bse), 'll': float(pm.llf), 'ame': L(mg.margeff), 'ame_se': L(mg.margeff_se), 'ame_d': L(mgd.margeff)}
# ---- normality ----
def nt(x):
    return {'skewZ': float(stats.skewtest(x).statistic), 'kurtZ': float(stats.kurtosistest(x).statistic), 'k2': float(stats.normaltest(x).statistic), 'jb': float(stats.jarque_bera(x).statistic),
            'ad': float(stats.anderson(x).statistic), 'lillie': float(lilliefors(x)[0]), 'sw': float(stats.shapiro(x).statistic)}
R['norm'] = {'berat_lahir': nt(s.berat_lahir), 'biaya_obat_rb': nt(s.biaya_obat_rb)}
# ---- reliability and propensity scores ----
R['alpha'] = float(pg.cronbach_alpha(s[['SK1', 'SK2', 'SK3', 'SK4']])[0])
lr = sm.Logit((l.kelompok == 'Intervensi').astype(float), sm.add_constant(np.column_stack([l.umur, l.imt, (l.merokok == 'Ya').astype(float)]))).fit(disp=0)
ps = lr.predict(); T = (l.kelompok == 'Intervensi').values; yy = l.td_bulan6.values
ate = np.sum(T * yy / ps) / np.sum(T / ps) - np.sum((1 - T) * yy / (1 - ps)) / np.sum((1 - T) / (1 - ps))
tr = np.where(T)[0]; co = np.where(~T)[0]; diffs = []
for i in tr:
    d = np.abs(ps[co] - ps[i]); diffs.append(yy[i] - yy[co[np.abs(d - d.min()) <= 1e-15]].mean())
R['psm'] = {'ate': float(ate), 'att': float(np.mean(diffs)), 'ps5': L(ps[:5])}
json.dump(R, open(os.path.join(HERE, 'reference_sem.json'), 'w'), indent=1)
print('Wrote test/reference_sem.json')
