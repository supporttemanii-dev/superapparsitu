/*
 * ARsitu Meta: meta-analysis screen. Data come from the extraction (one outcome) or from a manual table; results are
 * pooled with MetaEngine and drawn with MetaPlots. Options of each outcome are saved so the report uses the same model.
 */
const MetaAnalysis = (() => {
  const E = MetaEngine, P = MetaPlots, T = MetaTools, M = () => Meta;
  let ui = null;
  const pv = (p) => !isFinite(p) ? '-' : p < 0.001 ? '< 0' + M().dec() + '001' : fmt.n(p, 3);
  const nf = (x, d) => P.fmtN(x, d === undefined ? 2 : d, M().dec());

  // ---------------------------------------------------------------- data sets
  function sources() {
    const outs = M().cfg('outcomes').map(o => ({ id: o.id, name: o.name, kind: o.kind, measure: o.measure, outcome: o }));
    const man = (M().cfg('analyses').datasets || []).map(d => ({ id: 'man:' + d.id, name: d.name + ' (' + L('tabel manual', 'manual table') + ')', kind: d.kind, measure: d.measure, manual: d }));
    return outs.concat(man);
  }
  async function studiesFor(src) {
    if (src.manual) return src.manual.rows.map((r, i) => Object.assign({ id: 'm' + i, label: r.label || ('Study ' + (i + 1)), year: r.year, group: r.group, mods: Object.assign({ year: r.year }, r.mods || {}) }, r));
    const list = await M().extractions(), lab = M().labels(), out = [], o = src.outcome, ex = M().cfg('extraction');
    const fields = []; ex.form.forEach(sec => sec.fields.forEach(f => fields.push(f)));
    M().refList('included').forEach(r => {
      const e = M().finalEntry(list, r.id); if (!e) return;
      const d = e.data || {}, rows = (d.o || {})[o.id] || [];
      const mods = { year: r.tahun }; fields.forEach(f => { mods[f.label] = (d.f || {})[f.id]; });
      if (T.OUTCOME_KINDS[o.kind].arms) { rows.forEach(a => out.push(Object.assign({ study: lab[r.id] || MetaRefs.label(r), refId: r.id }, a))); return; }
      rows.forEach((x, i) => out.push(Object.assign({}, x, { id: r.id + '#' + i, refId: r.id, label: (lab[r.id] || MetaRefs.label(r)) + (x.label ? ' (' + x.label + ')' : ''), year: r.tahun, group: x.group, mods: Object.assign({}, mods, { [L('Subgrup (data)', 'Subgroup (data)')]: x.group }) })));
    });
    return out;
  }
  function modNames(studies) { const s = {}; studies.forEach(x => Object.keys(x.mods || {}).forEach(k => { if (x.mods[k] !== undefined && x.mods[k] !== '') s[k] = 1; })); return Object.keys(s); }

  // ---------------------------------------------------------------- screen
  async function render(body) {
    const srcs = sources(), saved = M().cfg('analyses').saved || {};
    if (!ui || !srcs.some(s => s.id === ui.src)) ui = { src: srcs.length ? srcs[0].id : '', tab: 'main' };
    body.innerHTML = `<div class="card"><div class="row wrap" style="gap:8px;align-items:flex-end">
        <div class="field grow" style="margin:0;min-width:220px"><label>${esc(L('Data', 'Data'))}</label><select class="inp" id="anSrc">${srcs.map(s => `<option value="${esc(s.id)}" ${s.id === ui.src ? 'selected' : ''}>${esc(s.name)}</option>`).join('') || `<option value="">${esc(L('Belum ada hasil atau tabel', 'No outcomes or tables yet'))}</option>`}</select></div>
        ${M().can('lead') ? `<button class="btn line" id="anNew">${I('table')} ${esc(L('Tabel manual baru', 'New manual table'))}</button>` : ''}${ui.src.indexOf('man:') === 0 && M().can('lead') ? `<button class="btn line" id="anEdit">${I('edit')} ${esc(L('Ubah tabel', 'Edit table'))}</button>` : ''}</div>
        <div class="help">${esc(L('Data hasil diambil dari ekstraksi (konsensus bila ada). Tabel manual dipakai untuk meta-analisis langsung tanpa alur skrining.', 'Outcome data come from the extraction (consensus when present). Manual tables allow a direct meta-analysis without the screening workflow.'))}</div></div>
      <div id="anOpts"></div><div id="anOut"></div>`;
    const ns = $('#anNew', body); if (ns) ns.onclick = () => manualTable(null, (d) => { ui.src = 'man:' + d.id; render(body); });
    const ed = $('#anEdit', body); if (ed) ed.onclick = () => manualTable(srcs.find(s => s.id === ui.src).manual, () => render(body));
    $('#anSrc', body).onchange = (e) => { ui.src = e.target.value; ui.opts = null; render(body); };
    const src = srcs.find(s => s.id === ui.src);
    if (!src) { $('#anOut', body).innerHTML = `<div class="card mt">${UI.empty(L('Tambahkan hasil (outcome) di Pengaturan dan isi ekstraksi, atau buat tabel manual.', 'Add outcomes in Settings and fill in the extraction, or create a manual table.'), 'stats')}</div>`; return; }
    const studies = await studiesFor(src), k = src.kind;
    const kd = T.OUTCOME_KINDS[k];
    const o = ui.opts || Object.assign({ measure: src.measure || kd.measures[0], model: 'random', method: 'REML', hksj: false, mh: true, level: 0.95, subgroup: '', mods: [], ref: '', smallBetter: src.outcome ? src.outcome.lowerBetter !== false : true }, saved[src.id] || {});
    ui.opts = o;
    const mods = modNames(studies);
    $('#anOpts', body).innerHTML = `<div class="card mt"><div class="opts">
      <div class="field"><label>${esc(L('Ukuran efek', 'Effect measure'))}</label><select class="inp" data-o="measure">${kd.measures.map(m => `<option value="${m}" ${o.measure === m ? 'selected' : ''}>${esc(m === 'DTA' ? L('Bivariat (Reitsma)', 'Bivariate (Reitsma)') : m)}</option>`).join('')}</select></div>
      ${k !== 'dta' ? `<div class="field"><label>${esc(L('Model', 'Model'))}</label><select class="inp" data-o="model"><option value="random" ${o.model === 'random' ? 'selected' : ''}>${esc(L('Efek acak', 'Random effects'))}</option><option value="fixed" ${o.model === 'fixed' ? 'selected' : ''}>${esc(L('Efek tetap', 'Fixed effect'))}</option></select></div>
      <div class="field"><label>${esc(L('Estimator τ²', 'τ² estimator'))}</label><select class="inp" data-o="method">${['REML', 'DL', 'PM', 'ML', 'HE'].map(m => `<option ${o.method === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>` : ''}
      ${!kd.arms && k !== 'dta' ? `<label class="row small"><input type="checkbox" data-o="hksj" ${o.hksj ? 'checked' : ''}> Hartung-Knapp (HKSJ)</label>${k === 'binary' ? `<label class="row small"><input type="checkbox" data-o="mh" ${o.mh ? 'checked' : ''}> ${esc(L('Mantel-Haenszel untuk efek tetap', 'Mantel-Haenszel for the fixed effect'))}</label>` : ''}
      <div class="field"><label>${esc(L('Subgrup', 'Subgroups'))}</label><select class="inp" data-o="subgroup"><option value="">${esc(L('Tidak ada', 'None'))}</option>${mods.map(m => `<option ${o.subgroup === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>
      <div class="field"><label>${esc(L('Moderator meta-regresi', 'Meta-regression moderators'))}</label><select class="inp" data-o="mods" multiple size="3">${mods.map(m => `<option ${o.mods.indexOf(m) >= 0 ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></div>` : ''}
      ${kd.arms ? `<div class="field"><label>${esc(L('Pembanding rujukan', 'Reference treatment'))}</label><select class="inp" data-o="ref"><option value="">${esc(L('otomatis', 'automatic'))}</option>${Array.from(new Set(studies.map(s => String(s.treatment)))).sort().map(t => `<option ${o.ref === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      <div class="field"><label>${esc(L('Arah', 'Direction'))}</label><select class="inp" data-o="smallBetter"><option value="1" ${o.smallBetter ? 'selected' : ''}>${esc(L('Lebih kecil lebih baik', 'Lower is better'))}</option><option value="0" ${!o.smallBetter ? 'selected' : ''}>${esc(L('Lebih besar lebih baik', 'Higher is better'))}</option></select></div>` : ''}
      </div><div class="row wrap" style="gap:8px"><span class="small muted grow">${fmt.n(kd.arms ? new Set(studies.map(s => s.study)).size : studies.length)} ${esc(L('studi/baris data', 'studies/data rows'))}</span>${M().can('lead') && src.outcome ? `<button class="btn sm line" id="anSave">${I('check')} ${esc(L('Pakai pengaturan ini di laporan', 'Use these settings in the report'))}</button>` : ''}</div></div>`;
    $$('[data-o]', body).forEach(inp => inp.onchange = () => {
      const kk = inp.dataset.o;
      if (inp.type === 'checkbox') o[kk] = inp.checked; else if (inp.multiple) o[kk] = Array.from(inp.selectedOptions).map(x => x.value); else if (kk === 'smallBetter') o[kk] = inp.value === '1'; else o[kk] = inp.value;
      results($('#anOut', body), src, studies, o);
    });
    const sv = $('#anSave', body); if (sv) sv.onclick = async () => { const a = M().cfg('analyses'); a.saved = Object.assign(a.saved || {}, { [src.id]: o }); try { await M().saveCfg('analyses', a); UI.toast(L('Disimpan untuk laporan', 'Saved for the report'), 'ok'); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); } };
    results($('#anOut', body), src, studies, o);
  }

  // ---------------------------------------------------------------- results
  function results(el, src, studies, o) {
    try {
      if (src.kind === 'dta') return dtaResults(el, src, studies, o);
      if (T.OUTCOME_KINDS[src.kind].arms) return nmaResults(el, src, studies, o);
      return pairResults(el, src, studies, o);
    } catch (e) {
      const msg = { NO_STUDIES: L('Belum ada data yang lengkap untuk dianalisis.', 'No complete data to analyse yet.'), TOO_FEW: L('Terlalu sedikit studi untuk analisis ini.', 'Too few studies for this analysis.'), NOT_CONNECTED: L('Jaringan tidak terhubung: setiap perlakuan harus terhubung lewat perbandingan.', 'The network is not connected: every treatment must be linked through comparisons.'), SINGULAR: L('Model tidak dapat diestimasi (matriks singular). Periksa moderator.', 'The model cannot be estimated (singular matrix). Check the moderators.') }[e.message] || ARSITU.errText(e);
      el.innerHTML = `<div class="card mt">${UI.empty(msg, 'stats')}</div>`;
    }
  }
  function opts(o) { return { measure: o.measure, method: o.method, model: o.model, hksj: o.hksj, mh: o.mh, level: o.level }; }
  function rawCols(kind, s) {
    if (kind === 'binary') return [s.raw.e1 + '/' + s.raw.n1, s.raw.e2 + '/' + s.raw.n2];
    if (kind === 'continuous') return [nf(E.util.num(s.raw.m1), 1) + ' (' + nf(E.util.num(s.raw.sd1), 1) + '), ' + s.raw.n1, nf(E.util.num(s.raw.m2), 1) + ' (' + nf(E.util.num(s.raw.sd2), 1) + '), ' + s.raw.n2];
    if (kind === 'proportion') return [s.raw.e + '/' + s.raw.n];
    if (kind === 'correlation') return [nf(E.util.num(s.raw.r)), String(s.raw.n)];
    return [];
  }
  function colHeads(kind, src) {
    const oc = src.outcome || {}, a = oc.labelI || L('Intervensi', 'Intervention'), b = oc.labelC || L('Kontrol', 'Control');
    if (kind === 'binary') return [a + ' n/N', b + ' n/N']; if (kind === 'continuous') return [a + ' mean (SD), n', b + ' mean (SD), n'];
    if (kind === 'proportion') return ['n/N']; if (kind === 'correlation') return ['r', 'n']; return [];
  }
  function hetText(res, main) {
    const r = res.random, t = r.test === 't';
    return 'τ² = ' + nf(r.tau2, 3) + '; Q = ' + nf(r.Q) + ', df = ' + r.Qdf + ' (p ' + (r.Qp < 0.001 ? '< 0' + M().dec() + '001' : '= ' + fmt.n(r.Qp, 3)) + '); I² = ' + nf(100 * r.I2, 0) + '%. ' +
      L('Uji efek keseluruhan: ', 'Overall effect: ') + (main.test === 't' || t ? 't' : 'z') + ' = ' + nf(main.stat) + ' (p ' + (main.p < 0.001 ? '< 0' + M().dec() + '001' : '= ' + fmt.n(main.p, 3)) + ')';
  }
  function forestRows(res, kind, sub, o) {
    const rows = [], mainKey = o.model === 'fixed' ? 'fixed' : 'random', wKey = o.model === 'fixed' ? 'wF' : 'wR';
    // proportions and correlations are drawn on their natural scale (the transformation is monotone)
    const bt = ['PLO', 'PFT', 'ZCOR'].indexOf(o.measure) >= 0 ? (x) => E.back(o.measure, x, res.nHarm) : (x) => x;
    const studyRow = (s) => ({ kind: 'study', label: s.label, est: bt(s.yi), lo: bt(s.lo), hi: bt(s.hi), w: s[wKey], cols: rawCols(kind, s) });
    const pooled = (r, lab) => ({ kind: 'pooled', label: lab, est: bt(r.est), lo: bt(r.lo), hi: bt(r.hi), w: 100 });
    const mname = (r) => (o.model === 'fixed' ? (r.method === 'MH' ? L('Efek tetap (MH)', 'Fixed effect (MH)') : L('Efek tetap (IV)', 'Fixed effect (IV)')) : L('Efek acak (', 'Random effects (') + r.method + (o.hksj ? ', HKSJ' : '') + ')');
    if (sub) {
      sub.groups.forEach(g => {
        rows.push({ kind: 'header', label: g.group });
        g.res.studies.forEach(s => rows.push(Object.assign(studyRow(s), { w: undefined })));
        const gr = g.res[mainKey]; rows.push(Object.assign(pooled(gr, L('Subtotal ', 'Subtotal ') + '(I² = ' + nf(100 * g.res.random.I2, 0) + '%)'), { w: undefined }));
        rows.push({ kind: 'blank' });
      });
    } else res.studies.forEach(s => rows.push(studyRow(s)));
    const m = res[mainKey]; rows.push(pooled(m, mname(m)));
    if (o.model !== 'fixed' && res.random.pi) rows.push({ kind: 'pi', label: L('Interval prediksi', 'Prediction interval'), pi: res.random.pi.map(bt) });
    return rows;
  }
  function interpret(res, src, o) {
    const m = o.model === 'fixed' ? res.fixed : res.random, ratio = res.ratio, b = (x) => E.back(o.measure, x, res.nHarm), oc = src.outcome || {};
    const nul = ratio ? 1 : 0, sig = m.p < 0.05, dir = b(m.est) < nul ? L('lebih rendah', 'lower') : L('lebih tinggi', 'higher');
    const het = res.random.I2 < 0.3 ? L('rendah', 'low') : res.random.I2 < 0.6 ? L('sedang', 'moderate') : res.random.I2 < 0.75 ? L('substansial', 'substantial') : L('tinggi', 'considerable');
    return L('Berdasarkan ', 'Pooling ') + res.studies.length + L(' studi, estimasi gabungan (', ' studies, the pooled estimate (') + o.measure + ') ' + L('adalah ', 'is ') + nf(b(m.est)) + ' (' + L('IK ', 'CI ') + Math.round(100 * o.level) + '% ' + nf(b(m.lo)) + L(' sampai ', ' to ') + nf(b(m.hi)) + '; p ' + (m.p < 0.001 ? '< 0' + M().dec() + '001' : '= ' + fmt.n(m.p, 3)) + '). ' +
      (sig ? L('Hasil ' + (oc.name || '') + ' secara bermakna ' + dir + ' pada kelompok ' + (oc.labelI || 'intervensi') + '.', (oc.name || 'The outcome') + ' was significantly ' + dir + ' in the ' + (oc.labelI || 'intervention') + ' group.') : L('Tidak ada perbedaan yang bermakna secara statistik.', 'There was no statistically significant difference.')) + ' ' +
      L('Heterogenitas ', 'Heterogeneity was ') + het + ' (I² = ' + nf(100 * res.random.I2, 0) + '%' + (res.random.pi ? L('; interval prediksi ', '; prediction interval ') + nf(b(res.random.pi[0])) + L(' sampai ', ' to ') + nf(b(res.random.pi[1])) : '') + ').';
  }

  function pairResults(el, src, studies, o) {
    const res = E.analyse(studies, opts(o)), kind = src.kind, ratio = res.ratio, m = o.model === 'fixed' ? res.fixed : res.random;
    const sub = o.subgroup ? E.subgroups(studies.map(s => Object.assign({}, s, { group: (s.mods || {})[o.subgroup] })), opts(o)) : null;
    const oc = src.outcome || {}, better = o.smallBetter !== false;
    const xl = [better ? L('Mendukung ', 'Favours ') + (oc.labelI || L('intervensi', 'intervention')) : L('Mendukung ', 'Favours ') + (oc.labelC || L('kontrol', 'control')), better ? L('Mendukung ', 'Favours ') + (oc.labelC || L('kontrol', 'control')) : L('Mendukung ', 'Favours ') + (oc.labelI || L('intervensi', 'intervention'))];
    const forest = P.forest(forestRows(res, kind, sub, o), { ratio, dec: M().dec(), colHeads: colHeads(kind, src), xLabel: ['proportion', 'correlation', 'mean'].indexOf(kind) >= 0 ? null : xl, footnote: hetText(res, m), studyHead: L('Studi', 'Study'), weightHead: L('Bobot', 'Weight'), estHead: o.measure + ' [' + Math.round(100 * o.level) + '% CI]', title: oc.name || src.name, nullValue: kind === 'proportion' || kind === 'mean' ? NaN : 0, noWeights: !!sub });
    const y = res.studies.map(s => s.yi), v = res.studies.map(s => s.vi), meth = o.model === 'fixed' ? 'FE' : o.method;
    const tabs = [['main', L('Ringkasan', 'Summary')], ['bias', L('Bias publikasi', 'Publication bias')], ['sens', L('Sensitivitas', 'Sensitivity')], ['reg', L('Meta-regresi', 'Meta-regression')]];
    el.innerHTML = `<div class="card mt"><div class="seg wrap" id="anTabs">${tabs.map(t => `<button type="button" data-t="${t[0]}" class="${ui.tab === t[0] ? 'on' : ''}">${esc(t[1])}</button>`).join('')}</div><div id="anTab" class="mt"></div></div>`;
    $$('[data-t]', el).forEach(b => b.onclick = () => { ui.tab = b.dataset.t; pairResults(el, src, studies, o); });
    const out = $('#anTab', el), back = (x) => E.back(o.measure, x, res.nHarm);
    if (ui.tab === 'main') {
      const sumRows = [[L('Efek tetap', 'Fixed effect') + (res.fixed.method === 'MH' ? ' (MH)' : ''), res.fixed], [L('Efek acak', 'Random effects') + ' (' + res.random.method + (o.hksj ? ', HKSJ' : '') + ')', res.random]];
      out.innerHTML = `<p class="interp">${esc(interpret(res, src, o))}</p>${MetaReport.figHtml(forest, 'forest_' + (oc.name || 'analysis'))}
        <div class="tbl-wrap mt"><table class="tbl"><thead><tr><th>${esc(L('Model', 'Model'))}</th><th class="num">${esc(o.measure)}</th><th class="num">${Math.round(100 * o.level)}% CI</th><th class="num">${esc(L('Statistik', 'Statistic'))}</th><th class="num">p</th></tr></thead><tbody>
        ${sumRows.map(r => `<tr><td>${esc(r[0])}</td><td class="num">${nf(back(r[1].est))}</td><td class="num">${nf(back(r[1].lo))}; ${nf(back(r[1].hi))}</td><td class="num">${r[1].test} = ${nf(r[1].stat)}</td><td class="num">${pv(r[1].p)}</td></tr>`).join('')}</tbody></table></div>
        <div class="tbl-wrap mt"><table class="tbl"><tbody>
          <tr><td>Q (df)</td><td class="num">${nf(res.random.Q)} (${res.random.Qdf}), p ${pv(res.random.Qp)}</td></tr>
          <tr><td>τ² [${Math.round(100 * o.level)}% CI, Q-profile]</td><td class="num">${nf(res.random.tau2, 4)} [${nf(res.random.tau2ci[0], 4)}; ${nf(res.random.tau2ci[1], 4)}]</td></tr>
          <tr><td>τ</td><td class="num">${nf(res.random.tau, 4)}</td></tr><tr><td>I²</td><td class="num">${nf(100 * res.random.I2, 1)}% [${nf(100 * res.random.I2ci[0], 1)}; ${nf(100 * res.random.I2ci[1], 1)}]</td></tr><tr><td>H²</td><td class="num">${nf(res.random.H2)}</td></tr>
          ${res.random.pi ? `<tr><td>${esc(L('Interval prediksi', 'Prediction interval'))}</td><td class="num">${nf(back(res.random.pi[0]))}; ${nf(back(res.random.pi[1]))}</td></tr>` : ''}</tbody></table></div>
        ${sub ? `<h4 class="mt">${esc(L('Subgrup: ', 'Subgroups: ')) + esc(o.subgroup)}</h4><div class="tbl-wrap"><table class="tbl"><thead><tr><th>${esc(L('Subgrup', 'Subgroup'))}</th><th class="num">k</th><th class="num">${esc(o.measure)} [CI]</th><th class="num">I²</th></tr></thead><tbody>${sub.groups.map(g => { const r = g.res[o.model === 'fixed' ? 'fixed' : 'random']; return `<tr><td>${esc(g.group)}</td><td class="num">${g.res.studies.length}</td><td class="num">${nf(back(r.est))} [${nf(back(r.lo))}; ${nf(back(r.hi))}]</td><td class="num">${nf(100 * g.res.random.I2, 0)}%</td></tr>`; }).join('')}</tbody></table></div>
          <p class="small">${esc(L('Uji perbedaan subgrup', 'Test for subgroup differences'))} (${esc(o.model === 'fixed' ? L('efek tetap', 'fixed effect') : L('efek acak', 'random effects'))}): Q = ${nf((o.model === 'fixed' ? sub.testFixed : sub.testRandom).Q)}, df = ${(o.model === 'fixed' ? sub.testFixed : sub.testRandom).df}, p ${pv((o.model === 'fixed' ? sub.testFixed : sub.testRandom).p)}</p>` : ''}
        ${res.excluded.length ? `<p class="small muted">${esc(L('Tidak dianalisis (data tidak lengkap atau nol ganda): ', 'Not analysed (incomplete data or double zero): ')) + res.excluded.map(x => esc(x.s.label)).join(', ')}</p>` : ''}
        <div class="row wrap mt" style="gap:6px"><button class="btn sm line" id="anR">${I('code')} ${esc(L('Skrip R (metafor)', 'R script (metafor)'))}</button><button class="btn sm line" id="anCsv">${I('dl')} ${esc(L('Data per studi (CSV)', 'Study data (CSV)'))}</button></div>`;
      $('#anR', out).onclick = () => UI.download(M().fileName('R').replace('.R', '_' + (o.measure) + '.R'), new Blob([MetaReport.rScript(src, studies, o)], { type: 'text/plain' }));
      $('#anCsv', out).onclick = () => UI.download(M().fileName('csv').replace('.csv', '_effects.csv'), new Blob([MetaRefs.toCSV(res.studies, [['label', 'Study'], [s => s.yi, 'yi'], [s => s.vi, 'vi'], [s => back(s.yi), o.measure], [s => back(s.lo), 'lower'], [s => back(s.hi), 'upper'], [s => s.wR, 'weight_random_%'], [s => s.wF, 'weight_fixed_%']])], { type: 'text/csv' }));
    } else if (ui.tab === 'bias') {
      const eg = E.egger(y, v), bg = E.begg(y, v), tf = E.trimfill(y, v, { method: meth });
      const pts = res.studies.map(s => ({ y: s.yi, se: s.se, label: s.label })).concat(tf && tf.k0 ? tf.fillY.map((yy, i) => ({ y: yy, se: Math.sqrt(tf.fillV[i]), filled: true, label: L('studi imputasi', 'imputed study') })) : []);
      out.innerHTML = `${res.studies.length < 10 ? `<div class="small" style="color:var(--warn)">${esc(L('Kurang dari 10 studi: uji asimetri funnel kurang bertenaga dan sebaiknya ditafsirkan hati-hati (Cochrane Handbook 13.3.5).', 'Fewer than 10 studies: funnel asymmetry tests have low power and should be read with caution (Cochrane Handbook 13.3.5).'))}</div>` : ''}
        ${MetaReport.figHtml(P.funnel(pts, { est: m.est, ratio, contours: true, dec: M().dec(), xTitle: o.measure + (ratio ? ' (log)' : ''), yTitle: L('Galat baku', 'Standard error') }), 'funnel')}
        <div class="tbl-wrap mt"><table class="tbl"><tbody>
          ${eg ? `<tr><td>${esc(L('Uji regresi Egger (intersep)', 'Egger regression test (intercept)'))}</td><td class="num">${nf(eg.intercept)} [${nf(eg.lo)}; ${nf(eg.hi)}], t = ${nf(eg.t)}, df = ${eg.df}, p ${pv(eg.p)}</td></tr>` : ''}
          ${bg ? `<tr><td>${esc(L('Korelasi peringkat Begg (Kendall τ)', 'Begg rank correlation (Kendall τ)'))}</td><td class="num">τ = ${nf(bg.tau, 3)}, z = ${nf(bg.z)}, p ${pv(bg.p)}</td></tr>` : ''}
          ${tf ? `<tr><td>Trim-and-fill (${tf.estimator})</td><td class="num">${esc(tf.k0 + L(' studi diimputasi di sisi ', ' studies imputed on the ') + (tf.side === 'left' ? L('kiri', 'left') : L('kanan', 'right')))}; ${esc(L('estimasi terkoreksi ', 'adjusted estimate '))}${nf(back(tf.adjusted.est))} [${nf(back(tf.adjusted.lo))}; ${nf(back(tf.adjusted.hi))}]</td></tr>` : ''}</tbody></table></div>`;
    } else if (ui.tab === 'sens') {
      const loo = E.leaveOneOut(y, v, { method: meth, hksj: o.hksj }), ord = res.studies.map((s, i) => i).sort((a, b) => String(res.studies[a].year || '').localeCompare(String(res.studies[b].year || ''))), cum = E.cumulative(y, v, ord, { method: meth, hksj: o.hksj }), bj = E.baujat(y, v);
      const looRows = loo.map((r, i) => r ? { kind: 'study', label: L('Tanpa ', 'Omitting ') + res.studies[i].label, est: r.est, lo: r.lo, hi: r.hi, cols: [nf(100 * r.I2, 0) + '%'] } : null).filter(Boolean).concat([{ kind: 'pooled', label: L('Semua studi', 'All studies'), est: m.est, lo: m.lo, hi: m.hi }]);
      const cumRows = cum.map((r, i) => ({ kind: 'study', label: '+ ' + res.studies[ord[i]].label, est: r.est, lo: r.lo, hi: r.hi, cols: [String(res.studies[ord[i]].year || '')] }));
      out.innerHTML = `<h4>${esc(L('Leave-one-out', 'Leave-one-out'))}</h4>${MetaReport.figHtml(P.forest(looRows, { ratio, dec: M().dec(), colHeads: ['I²'], noWeights: true, studyHead: L('Analisis', 'Analysis'), estHead: o.measure + ' [CI]' }), 'leave_one_out')}
        <h4 class="mt">${esc(L('Meta-analisis kumulatif (menurut tahun)', 'Cumulative meta-analysis (by year)'))}</h4>${MetaReport.figHtml(P.forest(cumRows, { ratio, dec: M().dec(), colHeads: [L('Tahun', 'Year')], noWeights: true, studyHead: L('Ditambahkan', 'Added'), estHead: o.measure + ' [CI]' }), 'cumulative')}
        <h4 class="mt">${esc(L('Plot Baujat', 'Baujat plot'))}</h4>${MetaReport.figHtml(P.scatter(bj.map((p, i) => ({ x: p.x, y: p.y, label: res.studies[i].label })), { xTitle: L('Kontribusi pada heterogenitas (Q)', 'Contribution to heterogeneity (Q)'), yTitle: L('Pengaruh pada estimasi gabungan', 'Influence on the pooled estimate'), labels: true, dec: M().dec(), zeroX: true, zeroY: true }), 'baujat')}`;
    } else if (ui.tab === 'reg') {
      if (!o.mods.length) { out.innerHTML = `<p class="small muted">${esc(L('Pilih satu atau lebih moderator di atas (mis. tahun, dosis, umur rata-rata).', 'Choose one or more moderators above (e.g. year, dose, mean age).'))}</p>`; }
      else {
        const ok = res.studies.filter(s => o.mods.every(md => s.raw.mods && s.raw.mods[md] !== undefined && s.raw.mods[md] !== ''));
        const D = E.design(ok.map(s => s.raw), o.mods), mr = E.metareg(ok.map(s => s.yi), ok.map(s => s.vi), D.X, { method: meth, knha: o.hksj, level: o.level });
        const single = o.mods.length === 1 && D.names.length === 2;
        let fig = '';
        if (single) { const xs = D.X.map(r => r[1]), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs); fig = MetaReport.figHtml(P.scatter(ok.map((s, i) => ({ x: xs[i], y: s.yi, r: mr.w[i], label: s.label })), { xTitle: o.mods[0], yTitle: o.measure + (ratio ? ' (log)' : ''), fit: [[x0, mr.coefs[0].b + mr.coefs[1].b * x0], [x1, mr.coefs[0].b + mr.coefs[1].b * x1]], dec: M().dec() }), 'bubble'); }
        out.innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${esc(L('Koefisien', 'Coefficient'))}</th><th class="num">b</th><th class="num">SE</th><th class="num">${mr.test === 'F' ? 't' : 'z'}</th><th class="num">p</th><th class="num">CI</th></tr></thead><tbody>
          ${mr.coefs.map((c, i) => `<tr><td>${esc(D.names[i])}</td><td class="num">${nf(c.b, 4)}</td><td class="num">${nf(c.se, 4)}</td><td class="num">${nf(c.stat)}</td><td class="num">${pv(c.p)}</td><td class="num">${nf(c.lo, 3)}; ${nf(c.hi, 3)}</td></tr>`).join('')}</tbody></table></div>
          <p class="small">k = ${mr.k}; τ² ${esc(L('residual', 'residual'))} = ${nf(mr.tau2, 4)}; R² = ${isFinite(mr.R2) ? nf(100 * mr.R2, 1) + '%' : '-'}; QE(${mr.QEdf}) = ${nf(mr.QE)}, p ${pv(mr.QEp)}; ${mr.test === 'F' ? 'F' : 'QM'}(${mr.QMdf}${mr.test === 'F' ? ', ' + (mr.k - mr.p) : ''}) = ${nf(mr.QM)}, p ${pv(mr.QMp)}</p>
          ${ok.length < 10 ? `<p class="small" style="color:var(--warn)">${esc(L('Meta-regresi dengan kurang dari 10 studi per moderator sebaiknya dihindari (Cochrane Handbook 10.11.5).', 'Meta-regression with fewer than 10 studies per moderator should generally be avoided (Cochrane Handbook 10.11.5).'))}</p>` : ''}${fig}`;
      }
    }
    MetaReport.bindFigs(el);
  }

  function dtaResults(el, src, studies, o) {
    const rows = studies.map(s => ({ tp: s.tp, fp: s.fp, fn: s.fn, tn: s.tn, label: s.label, id: s.id })), d = E.dta(rows, { level: o.level });
    const ci = (x) => nf(x.est, 3) + ' [' + nf(x.lo, 3) + '; ' + nf(x.hi, 3) + ']';
    const fr = (key) => P.forest(d.studies.map(s => { const a = key === 'sens' ? s.raw.tp : s.raw.tn, n = key === 'sens' ? s.raw.tp + s.raw.fn : s.raw.tn + s.raw.fp, p = a / n, z = E.util.crit(0.95), den = 1 + z * z / n, c = (p + z * z / (2 * n)) / den, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den; return { kind: 'study', label: s.label || '', est: p, lo: c - h, hi: c + h, cols: [a + '/' + n] }; }).concat([{ kind: 'pooled', label: L('Gabungan (bivariat)', 'Pooled (bivariate)'), est: d[key].est, lo: d[key].lo, hi: d[key].hi }]), { colHeads: [key === 'sens' ? 'TP/(TP+FN)' : 'TN/(TN+FP)'], noWeights: true, fixedRange: [0, 1], nullValue: NaN, dec: M().dec(), studyHead: L('Studi', 'Study'), estHead: (key === 'sens' ? L('Sensitivitas', 'Sensitivity') : L('Spesifisitas', 'Specificity')) + ' [CI]' });
    el.innerHTML = `<div class="card mt"><p class="interp">${esc(L('Model bivariat (Reitsma 2005, REML) dari ', 'Bivariate model (Reitsma 2005, REML) from ') + d.k + L(' studi: sensitivitas gabungan ', ' studies: pooled sensitivity ') + ci(d.sens) + L(', spesifisitas ', ', specificity ') + ci(d.spec) + '.')}</p>
      <div class="tbl-wrap"><table class="tbl"><tbody><tr><td>${esc(L('Sensitivitas', 'Sensitivity'))}</td><td class="num">${ci(d.sens)}</td></tr><tr><td>${esc(L('Spesifisitas', 'Specificity'))}</td><td class="num">${ci(d.spec)}</td></tr>
        <tr><td>${esc(L('Rasio odds diagnostik (DOR)', 'Diagnostic odds ratio (DOR)'))}</td><td class="num">${ci(d.dor)}</td></tr><tr><td>LR+</td><td class="num">${ci(d.lrp)}</td></tr><tr><td>LR-</td><td class="num">${ci(d.lrn)}</td></tr>
        <tr><td>τ² logit sens / logit spec</td><td class="num">${nf(d.tau2[0], 3)} / ${nf(d.tau2[1], 3)}</td></tr><tr><td>${esc(L('Korelasi (ρ)', 'Correlation (ρ)'))}</td><td class="num">${nf(d.rho, 3)}</td></tr></tbody></table></div>
      ${MetaReport.figHtml(P.sroc(d, { dec: M().dec(), xTitle: L('1 - spesifisitas', '1 - specificity'), yTitle: L('Sensitivitas', 'Sensitivity'), legend: ['SROC', L('Titik ringkasan', 'Summary point'), L('Daerah kepercayaan 95%', '95% confidence region'), L('Daerah prediksi 95%', '95% prediction region')] }), 'sroc')}
      <div class="grid2">${MetaReport.figHtml(fr('sens'), 'forest_sensitivity')}${MetaReport.figHtml(fr('spec'), 'forest_specificity')}</div>
      <button class="btn sm line mt" id="anR">${I('code')} ${esc(L('Skrip R (mada)', 'R script (mada)'))}</button></div>`;
    $('#anR', el).onclick = () => UI.download(M().fileName('R').replace('.R', '_dta.R'), new Blob([MetaReport.rScript(src, studies, o)], { type: 'text/plain' }));
    MetaReport.bindFigs(el);
  }

  function nmaResults(el, src, studies, o) {
    const con = E.armsToContrasts(studies, o.measure), res = E.nma(con, { smallBetter: o.smallBetter, level: o.level }), ratio = !!E.MEASURES[o.measure].ratio, back = (x) => ratio ? Math.exp(x) : x;
    const key = o.model === 'fixed' ? 'fixed' : 'random', L2 = res[key].league, trt = res.treatments, ref = o.ref && trt.indexOf(o.ref) >= 0 ? o.ref : trt[0], ri = trt.indexOf(ref);
    const order = trt.map((t, i) => i).sort((a, b) => res[key].pscore[b] - res[key].pscore[a]);
    const sizes = trt.map(t => studies.filter(s => String(s.treatment) === t).reduce((a, s) => a + (E.util.num(s.n) || 0), 0));
    const forestRows = trt.map((t, i) => i === ri ? null : { kind: 'study', label: t + ' vs ' + ref, est: L2[i][ri].est, lo: L2[i][ri].lo, hi: L2[i][ri].hi, cols: [nf(res[key].pscore[i], 2)] }).filter(Boolean);
    el.innerHTML = `<div class="card mt"><p class="interp">${esc(L('Network meta-analysis frekuentis (teori graf, Rücker 2012) dengan ', 'Frequentist network meta-analysis (graph theory, Rücker 2012) with ') + trt.length + L(' perlakuan, ', ' treatments, ') + res.k + L(' studi, dan ', ' studies and ') + res.m + L(' perbandingan berpasangan. ', ' pairwise comparisons. ') + L('Peringkat P-score tertinggi: ', 'Highest P-score: ') + trt[order[0]] + ' (' + nf(res[key].pscore[order[0]]) + ').')}</p>
      <div class="grid2">${MetaReport.figHtml(P.network(res, { sizes }), 'network')}<div>${MetaReport.figHtml(P.forest(forestRows, { ratio, dec: M().dec(), colHeads: ['P-score'], noWeights: true, studyHead: L('Perbandingan', 'Comparison'), estHead: o.measure + ' [CI]' }), 'nma_forest')}</div></div>
      <div class="tbl-wrap mt"><table class="tbl"><tbody><tr><td>${esc(L('Q total', 'Total Q'))} (df)</td><td class="num">${nf(res.Q)} (${res.df}), p ${pv(res.p)}</td></tr><tr><td>${esc(L('Heterogenitas dalam desain', 'Within-design heterogeneity'))}</td><td class="num">${nf(res.Qhet)} (${res.dfHet}), p ${pv(res.pHet)}</td></tr>
        <tr><td>${esc(L('Inkonsistensi antar-desain', 'Between-design inconsistency'))}</td><td class="num">${nf(res.Qinc)} (${res.dfInc}), p ${pv(res.pInc)}</td></tr><tr><td>τ² / I²</td><td class="num">${nf(res.tau2, 4)} / ${nf(100 * res.I2, 1)}%</td></tr></tbody></table></div>
      <h4 class="mt">${esc(L('Tabel liga', 'League table'))} (${esc(o.measure)}, ${esc(key === 'fixed' ? L('efek tetap', 'fixed effect') : L('efek acak', 'random effects'))})</h4>
      <div class="tbl-wrap"><table class="tbl league"><tbody>${order.map(i => `<tr>${order.map(j => i === j ? `<td class="diag">${esc(trt[i])}</td>` : `<td class="num ${L2[i][j].p < 0.05 ? 'sig' : ''}">${nf(back(L2[i][j].est))}<br><small>${nf(back(L2[i][j].lo))}; ${nf(back(L2[i][j].hi))}</small></td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="small muted">${esc(L('Sel menunjukkan perlakuan baris dibanding perlakuan kolom. Tebal: bermakna (p < 0,05).', 'Cells show the row treatment versus the column treatment. Bold: significant (p < 0.05).'))}</p>
      <h4 class="mt">P-score</h4><div class="tbl-wrap"><table class="tbl"><thead><tr><th>${esc(L('Perlakuan', 'Treatment'))}</th><th class="num">P-score</th></tr></thead><tbody>${order.map(i => `<tr><td>${esc(trt[i])}</td><td class="num">${nf(res[key].pscore[i], 3)}</td></tr>`).join('')}</tbody></table></div>
      <button class="btn sm line mt" id="anR">${I('code')} ${esc(L('Skrip R (netmeta)', 'R script (netmeta)'))}</button></div>`;
    $('#anR', el).onclick = () => UI.download(M().fileName('R').replace('.R', '_nma.R'), new Blob([MetaReport.rScript(src, studies, o)], { type: 'text/plain' }));
    MetaReport.bindFigs(el);
  }

  // ---------------------------------------------------------------- manual table (direct meta-analysis)
  function manualTable(ds, done) {
    const isNew = !ds; ds = ds ? JSON.parse(JSON.stringify(ds)) : { id: 'd' + Date.now().toString(36), name: '', kind: 'binary', measure: 'RR', rows: [{}, {}, {}] };
    const sh = UI.sheet(`<div id="mtBody"></div>`, { title: isNew ? L('Tabel manual baru', 'New manual table') : L('Ubah tabel manual', 'Edit manual table'), wide: true });
    function draw() {
      const k = T.OUTCOME_KINDS[ds.kind], cols = k.arms ? [['study', 'Studi', 'Study'], ['treatment', 'Perlakuan', 'Treatment']].concat(k.arms) : [['label', 'Studi', 'Study'], ['year', 'Tahun', 'Year']].concat(k.fields, [['group', 'Subgrup', 'Subgroup']]);
      $('#mtBody', sh).innerHTML = `<div class="grid2"><div class="field"><label>${esc(L('Nama', 'Name'))}</label><input class="inp" id="mtName" value="${esc(ds.name)}"></div>
        <div class="field"><label>${esc(L('Jenis data', 'Data type'))}</label><select class="inp" id="mtKind">${Object.keys(T.OUTCOME_KINDS).map(x => `<option value="${x}" ${ds.kind === x ? 'selected' : ''}>${esc(L(T.OUTCOME_KINDS[x].label[0], T.OUTCOME_KINDS[x].label[1]))}</option>`).join('')}</select></div></div>
        <div class="help">${esc(L('Tip: salin sel dari Excel lalu tempel ke kolom pertama; baris dan kolom terisi otomatis.', 'Tip: copy cells from Excel and paste into the first column; rows and columns fill in automatically.'))}</div>
        <div class="tbl-wrap mt"><table class="tbl ex"><thead><tr>${cols.map(c => `<th>${esc(L(c[1], c[2]))}</th>`).join('')}<th></th></tr></thead><tbody>${ds.rows.map((r, i) => `<tr>${cols.map((c, j) => `<td><input class="inp sm" data-r="${i}" data-c="${c[0]}" data-j="${j}" value="${esc(r[c[0]] === undefined ? '' : r[c[0]])}"></td>`).join('')}<td><button class="ibtn sm" data-del="${i}">${I('trash')}</button></td></tr>`).join('')}</tbody></table></div>
        <div class="row wrap mt" style="gap:8px"><button class="btn sm line" id="mtAdd">${I('plus')} ${esc(L('Baris', 'Row'))}</button><span class="grow"></span>${!isNew ? `<button class="btn sm danger line" id="mtDel">${I('trash')} ${esc(L('Hapus tabel', 'Delete table'))}</button>` : ''}<button class="btn" id="mtSave">${esc(L('Simpan', 'Save'))}</button></div>`;
      $('#mtName', sh).oninput = (e) => { ds.name = e.target.value; };
      $('#mtKind', sh).onchange = (e) => { ds.kind = e.target.value; ds.measure = T.OUTCOME_KINDS[ds.kind].measures[0]; draw(); };
      $$('[data-r]', sh).forEach(inp => {
        inp.oninput = () => { ds.rows[inp.dataset.r][inp.dataset.c] = inp.value; };
        inp.onpaste = (e) => {
          const t = (e.clipboardData || window.clipboardData).getData('text'); if (!/[\t\n]/.test(t)) return;
          e.preventDefault(); const lines = t.replace(/\r/g, '').split('\n').filter(x => x.trim() !== ''), r0 = Number(inp.dataset.r), j0 = Number(inp.dataset.j);
          lines.forEach((ln, a) => { const cells = ln.split('\t'); const row = ds.rows[r0 + a] || (ds.rows[r0 + a] = {}); cells.forEach((v, b) => { const c = cols[j0 + b]; if (c) row[c[0]] = v.trim(); }); });
          draw();
        };
      });
      $$('[data-del]', sh).forEach(b => b.onclick = () => { ds.rows.splice(Number(b.dataset.del), 1); draw(); });
      $('#mtAdd', sh).onclick = () => { ds.rows.push({}); draw(); };
      const del = $('#mtDel', sh); if (del) del.onclick = async () => { const a = M().cfg('analyses'); a.datasets = (a.datasets || []).filter(x => x.id !== ds.id); await M().saveCfg('analyses', a); sh.close(); ui.src = ''; done(ds); };
      $('#mtSave', sh).onclick = async () => {
        if (!ds.name.trim()) { UI.toast(L('Beri nama tabel', 'Name the table'), 'bad'); return; }
        ds.rows = ds.rows.filter(r => Object.keys(r).some(x => String(r[x]).trim() !== ''));
        const a = M().cfg('analyses'); a.datasets = (a.datasets || []).filter(x => x.id !== ds.id).concat([ds]);
        try { await M().saveCfg('analyses', a); sh.close(); done(ds); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); }
      };
    }
    draw();
  }

  // for the report: run the saved analysis of an outcome
  async function runSaved(outcome) {
    const src = sources().find(s => s.id === outcome.id); if (!src) return null;
    const studies = await studiesFor(src), kd = T.OUTCOME_KINDS[src.kind];
    const o = Object.assign({ measure: src.measure || kd.measures[0], model: 'random', method: 'REML', hksj: false, mh: true, level: 0.95, subgroup: '', mods: [], smallBetter: outcome.lowerBetter !== false }, (M().cfg('analyses').saved || {})[src.id] || {});
    try {
      if (src.kind === 'dta') return { src, o, studies, dta: E.dta(studies.map(s => ({ tp: s.tp, fp: s.fp, fn: s.fn, tn: s.tn, label: s.label })), { level: o.level }) };
      if (kd.arms) return { src, o, studies, nma: E.nma(E.armsToContrasts(studies, o.measure), { smallBetter: o.smallBetter }) };
      const res = E.analyse(studies, opts(o));
      return { src, o, studies, res, forest: P.forest(forestRows(res, src.kind, null, o), { ratio: res.ratio, dec: M().dec(), colHeads: colHeads(src.kind, src), footnote: hetText(res, o.model === 'fixed' ? res.fixed : res.random), studyHead: L('Studi', 'Study'), weightHead: L('Bobot', 'Weight'), estHead: o.measure + ' [95% CI]', nullValue: src.kind === 'proportion' || src.kind === 'mean' ? NaN : 0 }), text: interpret(res, src, o) };
    } catch (e) { return { src, o, studies, error: e.message }; }
  }
  return { render, runSaved, studiesFor, sources };
})();
