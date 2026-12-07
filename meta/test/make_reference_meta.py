"""
Reference values for the ARsitu Meta engine (meta/js/engine.js).
Libraries: SciPy, statsmodels (combine_effects, StratifiedTable, OLS), PyMARE (REML/ML likelihood estimators),
plus independent NumPy implementations where no Python library exists (Hartung-Knapp, Q-profile, trim-and-fill,
bivariate diagnostic model, graph-theoretical network meta-analysis).
Run:  python3 meta/test/make_reference_meta.py   ->   meta/test/reference_meta.json
"""
import json, math, os
import numpy as np
from scipy import stats, optimize, special
import statsmodels.api as sm
from statsmodels.stats.meta_analysis import combine_effects, effectsize_2proportions
from statsmodels.stats.contingency_tables import StratifiedTable
from pymare.estimators import VarianceBasedLikelihoodEstimator as VBL

out = {}
def fl(x): return None if x is None or (isinstance(x, float) and not math.isfinite(x)) else float(x)

# ---------------------------------------------------------------- distributions
pts = []
for z in [-3.7, -1.96, -0.3, 0, 0.8, 2.5, 5.2]: pts.append(['pnorm', [z], stats.norm.cdf(z)])
for p in [0.001, 0.025, 0.4, 0.5, 0.9, 0.975, 0.9999]: pts.append(['qnorm', [p], stats.norm.ppf(p)])
for t, df in [(-2.5, 3), (0.4, 7), (2.1, 5), (3.3, 30), (1.7, 200)]: pts.append(['pt', [t, df], stats.t.cdf(t, df)])
for p, df in [(0.975, 2), (0.975, 10), (0.9, 4), (0.05, 12)]: pts.append(['qt', [p, df], stats.t.ppf(p, df)])
for x, df in [(0.5, 1), (3.84, 1), (12.3, 12), (152.233, 12), (40, 60)]: pts.append(['pchisq', [x, df], stats.chi2.cdf(x, df)])
for p, df in [(0.025, 12), (0.975, 12), (0.95, 2), (0.5, 30)]: pts.append(['qchisq', [p, df], stats.chi2.ppf(p, df)])
for x, a, b in [(3, 2, 10), (0.7, 3, 25), (5.5, 1, 8)]: pts.append(['pf', [x, a, b], stats.f.cdf(x, a, b)])
out['dist'] = [[n, a, float(v)] for n, a, v in pts]

# ---------------------------------------------------------------- binary: BCG vaccine trials (dat.bcg in metafor)
bcg = [[4, 119, 11, 128], [6, 300, 29, 274], [3, 228, 11, 209], [62, 13536, 248, 12619], [33, 5036, 47, 5761], [180, 1361, 372, 1079], [8, 2537, 10, 619],
       [505, 87886, 499, 87892], [29, 7470, 45, 7232], [17, 1699, 65, 1600], [186, 50448, 141, 27197], [5, 2493, 3, 2338], [27, 16886, 29, 17825]]
e1 = np.array([r[0] for r in bcg], float); n1 = np.array([r[0] + r[1] for r in bcg], float)
e2 = np.array([r[2] for r in bcg], float); n2 = np.array([r[2] + r[3] for r in bcg], float)
out['bcg'] = {'rows': [{'e1': int(a), 'n1': int(b), 'e2': int(c), 'n2': int(d)} for a, b, c, d in zip(e1, n1, e2, n2)]}
for meas, stat in [('OR', 'odds-ratio'), ('RR', 'risk-ratio'), ('RD', 'diff')]:
    y, v = effectsize_2proportions(e1, n1, e2, n2, statistic=stat)
    out['bcg'][meas] = {'yi': list(map(float, y)), 'vi': list(map(float, v))}

def pool_ref(y, v):
    y = np.asarray(y, float); v = np.asarray(v, float); k = len(y); res = {}
    dl = combine_effects(y, v, method_re='chi2'); pm = combine_effects(y, v, method_re='iterated')
    res['FE'] = {'est': dl.mean_effect_fe, 'se': dl.sd_eff_w_fe, 'Q': dl.q}
    res['DL'] = {'est': dl.mean_effect_re, 'se': dl.sd_eff_w_re, 'tau2': dl.tau2}
    res['PM'] = {'est': pm.mean_effect_re, 'se': pm.sd_eff_w_re, 'tau2': pm.tau2}
    X = np.ones((k, 1))
    for m in ['REML', 'ML']:
        est = VBL(method=m.lower()).fit(y[:, None], v[:, None], X)
        t2 = float(np.asarray(est.params_['tau2']).ravel()[0]); w = 1 / (v + t2)
        res[m] = {'est': float(np.sum(w * y) / np.sum(w)), 'se': math.sqrt(1 / np.sum(w)), 'tau2': t2}
    # Hartung-Knapp on REML
    t2 = res['REML']['tau2']; w = 1 / (v + t2); mu = np.sum(w * y) / np.sum(w); q = np.sum(w * (y - mu) ** 2) / (k - 1)
    se = math.sqrt(q / np.sum(w)); tc = stats.t.ppf(0.975, k - 1)
    res['HKSJ'] = {'est': mu, 'se': se, 'lo': mu - tc * se, 'hi': mu + tc * se, 'p': 2 * stats.t.sf(abs(mu / se), k - 1)}
    # I2 and prediction interval (REML)
    wf = 1 / v; s2 = (k - 1) * np.sum(wf) / (np.sum(wf) ** 2 - np.sum(wf ** 2))
    res['REML']['I2'] = t2 / (t2 + s2)
    seR = res['REML']['se']; tp = stats.t.ppf(0.975, k - 2)
    res['REML']['pi'] = [mu - tp * math.sqrt(t2 + seR ** 2), mu + tp * math.sqrt(t2 + seR ** 2)]
    # Q-profile CI for tau2
    def qgen(t): ww = 1 / (v + t); m = np.sum(ww * y) / np.sum(ww); return np.sum(ww * (y - m) ** 2)
    up, lw = stats.chi2.ppf(0.975, k - 1), stats.chi2.ppf(0.025, k - 1)
    lo = 0.0 if qgen(0) < up else optimize.brentq(lambda t: qgen(t) - up, 0, 1e4)
    hi = 0.0 if qgen(0) < lw else optimize.brentq(lambda t: qgen(t) - lw, 0, 1e4)
    res['tau2ci'] = [lo, hi]
    return {m: ({kk: (fl(vv) if not isinstance(vv, list) else [fl(x) for x in vv]) for kk, vv in d.items()} if isinstance(d, dict) else [fl(x) for x in d]) for m, d in res.items()}

yb, vb = effectsize_2proportions(e1, n1, e2, n2, statistic='risk-ratio')
out['bcg']['pool'] = pool_ref(yb, vb)

# Mantel-Haenszel: odds ratio from statsmodels; risk ratio and risk difference from the Greenland-Robins formulas
tables = [np.array([[a, b - a], [c, d - c]]) for a, b, c, d in zip(e1, n1, e2, n2)]
st = StratifiedTable(tables)
N = n1 + n2; a, b, c, d = e1, n1 - e1, e2, n2 - e2
rr = np.sum(a * n2 / N) / np.sum(c * n1 / N); var_rr = np.sum((n1 * n2 * (a + c) - a * c * N) / N ** 2) / (np.sum(a * n2 / N) * np.sum(c * n1 / N))
w = n1 * n2 / N; rd = np.sum((a * n2 - c * n1) / N) / np.sum(w); var_rd = np.sum((a * b * n2 ** 3 + c * d * n1 ** 3) / (n1 * n2 * N ** 2)) / np.sum(w) ** 2
out['bcg']['mh'] = {'OR': {'est': math.log(st.oddsratio_pooled), 'se': float(st.logodds_pooled_se)}, 'RR': {'est': math.log(rr), 'se': math.sqrt(var_rr)}, 'RD': {'est': float(rd), 'se': math.sqrt(var_rd)}}

# ---------------------------------------------------------------- continuous: mean difference and Hedges g
rng = np.random.default_rng(20261207)
cont = []
for i in range(9):
    na, nb = int(rng.integers(20, 120)), int(rng.integers(20, 120))
    cont.append({'m1': round(float(rng.normal(132 - 6, 4)), 1), 'sd1': round(float(rng.uniform(9, 18)), 1), 'n1': na, 'm2': round(float(rng.normal(132, 4)), 1), 'sd2': round(float(rng.uniform(9, 18)), 1), 'n2': nb,
                 'year': 2005 + i, 'group': 'Asia' if i % 3 else 'Europe', 'dose': round(float(rng.uniform(1, 5)), 1)})
m1 = np.array([r['m1'] for r in cont]); s1 = np.array([r['sd1'] for r in cont]); q1 = np.array([r['n1'] for r in cont], float)
m2 = np.array([r['m2'] for r in cont]); s2 = np.array([r['sd2'] for r in cont]); q2 = np.array([r['n2'] for r in cont], float)
md = m1 - m2; vmd = s1 ** 2 / q1 + s2 ** 2 / q2
mm = q1 + q2 - 2; sp = np.sqrt(((q1 - 1) * s1 ** 2 + (q2 - 1) * s2 ** 2) / mm)
J = np.exp(special.gammaln(mm / 2) - 0.5 * np.log(mm / 2) - special.gammaln((mm - 1) / 2)); g = J * md / sp; vg = 1 / q1 + 1 / q2 + g ** 2 / (2 * (q1 + q2))
out['cont'] = {'rows': cont, 'MD': {'yi': md.tolist(), 'vi': vmd.tolist(), 'pool': pool_ref(md, vmd)}, 'SMD': {'yi': g.tolist(), 'vi': vg.tolist(), 'pool': pool_ref(g, vg)}}

# subgroups (REML within each group, Cochrane test of subgroup differences on the random-effects estimates)
grp = np.array([r['group'] for r in cont]); sub = {}
ests, ses = [], []
for gname in ['Europe', 'Asia']:
    m = grp == gname; est = VBL(method='reml').fit(md[m][:, None], vmd[m][:, None], np.ones((m.sum(), 1)))
    t2 = float(np.asarray(est.params_['tau2']).ravel()[0]); w_ = 1 / (vmd[m] + t2); mu = np.sum(w_ * md[m]) / np.sum(w_)
    sub[gname] = {'est': float(mu), 'se': math.sqrt(1 / np.sum(w_)), 'tau2': t2}; ests.append(mu); ses.append(math.sqrt(1 / np.sum(w_)))
ests = np.array(ests); vv = np.array(ses) ** 2; ww = 1 / vv; mu = np.sum(ww * ests) / np.sum(ww); Qb = float(np.sum(ww * (ests - mu) ** 2))
out['cont']['subgroups'] = {'groups': sub, 'Q': Qb, 'p': float(stats.chi2.sf(Qb, 1))}

# meta-regression on dose and year (REML, PyMARE; Knapp-Hartung variant computed from the same tau2)
X = np.column_stack([np.ones(len(cont)), [r['dose'] for r in cont]])
est = VBL(method='reml').fit(md[:, None], vmd[:, None], X)
t2 = float(np.asarray(est.params_['tau2']).ravel()[0]); W = np.diag(1 / (vmd + t2)); A = np.linalg.inv(X.T @ W @ X); beta = A @ X.T @ W @ md
res = md - X @ beta; s2kh = float(res @ W @ res) / (len(md) - 2)
Wf = np.diag(1 / vmd); bf = np.linalg.solve(X.T @ Wf @ X, X.T @ Wf @ md); QE = float((md - X @ bf) @ Wf @ (md - X @ bf))
out['cont']['metareg'] = {'tau2': t2, 'b': beta.tolist(), 'se': np.sqrt(np.diag(A)).tolist(), 'seKH': np.sqrt(np.diag(A) * s2kh).tolist(), 'QE': QE,
                          'QM': float(beta[1] ** 2 / A[1, 1]), 'QMp': float(stats.chi2.sf(beta[1] ** 2 / A[1, 1], 1))}

# Egger (OLS of y/se on 1/se) and Begg (Kendall tau-b, normal approximation)
se = np.sqrt(vmd); ols = sm.OLS(md / se, sm.add_constant(1 / se)).fit()
out['cont']['egger'] = {'intercept': float(ols.params[0]), 'se': float(ols.bse[0]), 't': float(ols.tvalues[0]), 'p': float(ols.pvalues[0])}
wf = 1 / vmd; mufe = np.sum(wf * md) / np.sum(wf); ys = (md - mufe) / np.sqrt(vmd - 1 / np.sum(wf))
kt = stats.kendalltau(ys, vmd, method='asymptotic')
out['cont']['begg'] = {'tau': float(kt.statistic), 'p': float(kt.pvalue)}

# leave-one-out (DL) and cumulative by year (DL)
loo = []
for i in range(len(md)):
    m = np.arange(len(md)) != i; r = combine_effects(md[m], vmd[m], method_re='chi2'); loo.append(float(r.mean_effect_re))
out['cont']['loo'] = loo

# trim-and-fill, estimator L0, fixed-effect model (independent implementation of Duval and Tweedie / metafor)
def fe_est(y, v): w = 1 / v; return np.sum(w * y) / np.sum(w)
def trimfill(y, v):
    k = len(y)
    Xs = np.column_stack([np.ones(k), np.sqrt(v)]); Wf = np.diag(1 / v); slope = np.linalg.solve(Xs.T @ Wf @ Xs, Xs.T @ Wf @ y)[1]
    side = 'right' if slope < 0 else 'left'; flip = -1 if side == 'right' else 1
    idx = np.argsort(flip * y, kind='stable'); ys_ = flip * y[idx]; vs_ = v[idx]
    k0, prev, b = 0, -1, 0.0
    while k0 != prev:
        prev = k0; b = fe_est(ys_[:k - k0], vs_[:k - k0]); yc = ys_ - b
        order = sorted(range(k), key=lambda i: (abs(yc[i]), i)); rank = np.empty(k); rank[order] = np.arange(1, k + 1)
        Sr = np.sum(rank[yc > 0]); k0 = max(0, int(round((4 * Sr - k * (k + 1)) / (2 * k - 1))))
    fy = flip * (2 * b - ys_[k - k0:]); fv = vs_[k - k0:]
    return {'k0': k0, 'side': side, 'est': float(fe_est(np.concatenate([y, fy]), np.concatenate([v, fv])))}
skew_y = np.array([0.42, 0.61, 0.35, 0.80, 0.95, 0.30, 1.10, 0.52, 0.75, 1.30]); skew_v = np.array([0.010, 0.030, 0.008, 0.060, 0.090, 0.006, 0.150, 0.020, 0.050, 0.200])
out['trimfill'] = {'y': skew_y.tolist(), 'v': skew_v.tolist(), 'FE': trimfill(skew_y, skew_v)}

# ---------------------------------------------------------------- proportions (Freeman-Tukey and logit) and correlations
props = [{'e': int(x), 'n': int(n)} for x, n in [(12, 80), (30, 150), (7, 64), (45, 210), (18, 95), (0, 40), (22, 130)]]
x = np.array([p['e'] for p in props], float); n = np.array([p['n'] for p in props], float)
yft = 0.5 * (np.arcsin(np.sqrt(x / (n + 1))) + np.arcsin(np.sqrt((x + 1) / (n + 1)))); vft = 1 / (4 * n + 2)
dl = combine_effects(yft, vft, method_re='chi2'); nh = len(n) / np.sum(1 / n)
def ipft(t, nn):
    s = math.sin(2 * t); v_ = s + (s - 1 / s) / nn
    return 0.5 * (1 - np.sign(math.cos(2 * t)) * math.sqrt(1 - v_ ** 2))
xl = np.where((x == 0) | (x == n), x + 0.5, x); nl = np.where((x == 0) | (x == n), n + 1, n)
ylo = np.log(xl / (nl - xl)); vlo = 1 / xl + 1 / (nl - xl)
out['prop'] = {'rows': props, 'PFT': {'yi': yft.tolist(), 'vi': vft.tolist(), 'DL': float(dl.mean_effect_re), 'back': ipft(float(dl.mean_effect_re), nh)},
               'PLO': {'yi': ylo.tolist(), 'vi': vlo.tolist()}}
cors = [{'r': r, 'n': nn} for r, nn in [(0.31, 120), (0.12, 80), (0.45, 60), (0.28, 200), (0.05, 150)]]
zr = np.arctanh([c['r'] for c in cors]); vz = 1 / (np.array([c['n'] for c in cors]) - 3); dlz = combine_effects(zr, vz, method_re='chi2')
out['cor'] = {'rows': cors, 'DL': float(dlz.mean_effect_re), 'back': float(np.tanh(dlz.mean_effect_re))}

# ---------------------------------------------------------------- diagnostic accuracy: bivariate model (REML)
dta = [[45, 12, 5, 88], [30, 41, 10, 119], [62, 9, 8, 71], [25, 6, 25, 104], [80, 52, 12, 156], [18, 4, 9, 61], [55, 40, 9, 96], [40, 3, 24, 103], [33, 30, 3, 64], [70, 10, 30, 200], [21, 14, 2, 50]]
D = np.array(dta, float); y1 = np.log(D[:, 0] / D[:, 2]); y2 = np.log(D[:, 3] / D[:, 1]); v1 = 1 / D[:, 0] + 1 / D[:, 2]; v2 = 1 / D[:, 3] + 1 / D[:, 1]
def negll(th):
    t1, t2, rho = math.exp(th[0]), math.exp(th[1]), math.tanh(th[2]); S = np.array([[t1 ** 2, rho * t1 * t2], [rho * t1 * t2, t2 ** 2]])
    Vi = [np.linalg.inv(np.diag([a, b]) + S) for a, b in zip(v1, v2)]; SW = sum(Vi); C = np.linalg.inv(SW)
    mu = C @ sum(V @ np.array([a, b]) for V, a, b in zip(Vi, y1, y2))
    ll = 0.0
    for V, a, b in zip(Vi, y1, y2): r = np.array([a, b]) - mu; ll += -0.5 * (-math.log(np.linalg.det(V)) + r @ V @ r)
    return -(ll - 0.5 * math.log(np.linalg.det(SW))), mu, C, (t1, t2, rho)
best = None
for start in ([0, 0, 0], [-1, -1, 0.3], [0.5, -0.5, -0.5]):
    r = optimize.minimize(lambda th: negll(th)[0], start, method='Nelder-Mead', options={'xatol': 1e-10, 'fatol': 1e-12, 'maxiter': 20000})
    if best is None or r.fun < best.fun: best = r
f, mu, C, (t1, t2, rho) = negll(best.x)
ex = lambda z: 1 / (1 + math.exp(-z))
out['dta'] = {'rows': [{'tp': int(a), 'fp': int(b), 'fn': int(c), 'tn': int(d)} for a, b, c, d in dta], 'mu': mu.tolist(), 'se': np.sqrt(np.diag(C)).tolist(),
              'tau2': [t1 ** 2, t2 ** 2], 'rho': rho, 'sens': ex(mu[0]), 'spec': ex(mu[1]), 'dor': math.exp(mu[0] + mu[1])}

# ---------------------------------------------------------------- network meta-analysis (fixed effect, graph theory with numpy pinv)
arms = [  # study, treatment, events, n  (one three-arm study)
    ('S1', 'A', 9, 140), ('S1', 'B', 23, 140), ('S2', 'A', 75, 731), ('S2', 'C', 363, 714), ('S3', 'A', 2, 106), ('S3', 'C', 9, 205), ('S4', 'B', 11, 78), ('S4', 'C', 12, 85),
    ('S5', 'A', 58, 549), ('S5', 'D', 237, 1561), ('S6', 'B', 20, 49), ('S6', 'D', 16, 43), ('S7', 'A', 0, 33), ('S7', 'B', 9, 48), ('S8', 'C', 3, 100), ('S8', 'D', 31, 98),
    ('S9', 'A', 10, 120), ('S9', 'B', 18, 118), ('S9', 'C', 24, 121), ('S10', 'C', 41, 250), ('S10', 'D', 52, 246)]
out['nma'] = {'arms': [{'study': s, 'treatment': t, 'e': e, 'n': nn} for s, t, e, nn in arms]}
def or_(a, n1_, c, n2_):
    b, d = n1_ - a, n2_ - c
    if 0 in (a, b, c, d): a, b, c, d = a + .5, b + .5, c + .5, d + .5
    return math.log(a * d / (b * c)), 1 / a + 1 / b + 1 / c + 1 / d
studies = {}
for s, t, e, nn in arms: studies.setdefault(s, []).append((t, e, nn))
trts = sorted({t for _, t, _, _ in arms}); ti = {t: i for i, t in enumerate(trts)}; nT = len(trts)
rows, W, TE, contr = [], [], [], []
for s, lst in studies.items():
    pairs = [(i, j) for i in range(len(lst)) for j in range(i + 1, len(lst))]
    ests = [or_(lst[i][1], lst[i][2], lst[j][1], lst[j][2]) for i, j in pairs]
    m_ = len(lst)
    if m_ == 2: wts = [1 / ests[0][1]]
    else:
        Rm = np.zeros((m_, m_))
        for (i, j), (te, va) in zip(pairs, ests): Rm[i, j] = Rm[j, i] = va
        Pc = np.eye(m_) - np.ones((m_, m_)) / m_; Lm = np.linalg.pinv(-0.5 * Pc @ Rm @ Pc)
        wts = [-Lm[i, j] for i, j in pairs]
    for (i, j), (te, va), w_ in zip(pairs, ests, wts):
        r = np.zeros(nT); r[ti[lst[i][0]]] = 1; r[ti[lst[j][0]]] = -1; rows.append(r); W.append(w_); TE.append(te)
        contr.append({'study': s, 't1': lst[i][0], 't2': lst[j][0], 'TE': te, 'seTE': math.sqrt(va)})
B = np.array(rows); Wm = np.diag(W); TE = np.array(TE); Lp = np.linalg.pinv(B.T @ Wm @ B); dd = Lp @ B.T @ Wm @ TE
Q = float((TE - B @ dd) @ Wm @ (TE - B @ dd)); dfq = sum(len(l) - 1 for l in studies.values()) - (nT - 1)
league = [[float(dd[i] - dd[j]) for j in range(nT)] for i in range(nT)]
seL = [[float(math.sqrt(max(0, Lp[i, i] + Lp[j, j] - 2 * Lp[i, j]))) for j in range(nT)] for i in range(nT)]
ps = []
for i in range(nT):
    ps.append(float(np.mean([1 - stats.norm.cdf(league[i][j] / seL[i][j]) for j in range(nT) if j != i])))
out['nma'].update({'contrasts': contr, 'treatments': trts, 'Q': Q, 'df': dfq, 'league': league, 'se': seL, 'pscore': ps})

path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'reference_meta.json')
with open(path, 'w') as fh: json.dump(out, fh, indent=1)
print('wrote', path)
