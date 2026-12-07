/*
 * ARsitu Meta: report. PRISMA 2020 flow diagram and checklist, characteristics of included studies, GRADE summary of
 * findings, figure downloads (SVG/PNG), Word report and R scripts (metafor, mada, netmeta) for reproducibility.
 */
const MetaReport = (() => {
  const T = MetaTools, E = MetaEngine, P = MetaPlots, M = () => Meta;
  const nf = (x, d) => P.fmtN(x, d === undefined ? 2 : d, M().dec());

  // ---------------------------------------------------------------- figures
  function figHtml(svg, name) { return `<figure class="fig" data-name="${esc(String(name).replace(/[^\w-]+/g, '_'))}"><div class="fig-svg">${svg}</div><figcaption class="row" style="gap:6px;justify-content:flex-end"><button class="btn sm line" data-svg>${I('dl')} SVG</button><button class="btn sm line" data-png>${I('dl')} PNG</button></figcaption></figure>`; }
  function bindFigs(root) {
    $$('figure.fig', root).forEach(f => {
      const svg = () => f.querySelector('svg').outerHTML, name = f.dataset.name || 'figure';
      const a = $('[data-svg]', f), b = $('[data-png]', f);
      if (a && !a.onclick) a.onclick = () => UI.download(name + '.svg', new Blob([svg()], { type: 'image/svg+xml' }));
      if (b && !b.onclick) b.onclick = async () => { try { UI.download(name + '.png', await png(svg(), 3)); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); } };
    });
  }
  function png(svgText, scale) {
    return new Promise((res, rej) => {
      const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svgText), w = m ? Number(m[1]) : 800, h = m ? Number(m[2]) : 600, img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = Math.round(w * scale); c.height = Math.round(h * scale); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); c.toBlob(bl => bl ? res(bl) : rej(new Error('PNG')), 'image/png'); };
      img.onerror = () => rej(new Error('PNG'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText);
    });
  }
  async function pngBytes(svgText, scale) { const b = await png(svgText, scale || 2); const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svgText); return { png: new Uint8Array(await b.arrayBuffer()), width: m ? Number(m[1]) : 800, height: m ? Number(m[2]) : 600 }; }

  // ---------------------------------------------------------------- PRISMA counts and diagram
  function prismaCounts() {
    const st = M().S.state || { imports: [] }, refs = M().refList(), pr = M().cfg('prisma');
    const by = {}; (st.imports || []).forEach(i => { const k = i.source || L('Sumber lain', 'Other source'); by[k] = (by[k] || 0) + Number(i.count || 0); });
    const cnt = (t) => refs.filter(r => r.tahap === t).length, notRet = refs.filter(r => r.tahap === 'excluded_ft' && /tidak tersedia|not available|not retrieved/i.test(r.alasan)).length;
    const reasons = {}; refs.filter(r => r.tahap === 'excluded_ft' && !/tidak tersedia|not available|not retrieved/i.test(r.alasan)).forEach(r => { const k = r.alasan || L('Tanpa alasan', 'No reason'); reasons[k] = (reasons[k] || 0) + 1; });
    const total = refs.length, dup = cnt('duplicate'), screened = total - dup, exTA = cnt('excluded_ta'), sought = screened - exTA - cnt('ta'), nr = notRet + Number(pr.notRetrieved || 0);
    return { sources: Object.keys(by).map(k => ({ name: k, n: by[k] })), duplicates: dup, automation: Number(pr.automation || 0), removedOther: Number(pr.removedOther || 0), screened, excludedTA: exTA, sought, notRetrieved: nr, assessed: sought - nr,
      reasons: Object.keys(reasons).map(k => [k, reasons[k]]).sort((a, b) => b[1] - a[1]), excludedFT: cnt('excluded_ft') - notRet, included: cnt('included'), pendingTA: cnt('ta'), pendingFT: cnt('ft'), otherSources: pr.otherSources || [] };
  }
  function prismaLabels() {
    return { head: L('Identifikasi studi melalui basis data dan register', 'Identification of studies via databases and registers'), headOther: L('Identifikasi melalui metode lain', 'Identification via other methods'),
      identified: L('Rekaman teridentifikasi dari:', 'Records identified from:'), removed: L('Rekaman dihapus sebelum skrining:', 'Records removed before screening:'), dups: L('Rekaman duplikat', 'Duplicate records'),
      automation: L('Ditandai tidak layak oleh alat otomasi', 'Marked ineligible by automation tools'), otherReasons: L('Dihapus karena alasan lain', 'Removed for other reasons'),
      screened: L('Rekaman diskrining', 'Records screened'), excludedTA: L('Rekaman dikeluarkan', 'Records excluded'), sought: L('Laporan dicari untuk diambil', 'Reports sought for retrieval'),
      notRetrieved: L('Laporan tidak berhasil diambil', 'Reports not retrieved'), assessed: L('Laporan dinilai kelayakannya', 'Reports assessed for eligibility'), excludedFT: L('Laporan dikeluarkan:', 'Reports excluded:'),
      included: L('Studi disertakan dalam review', 'Studies included in review'), reports: L('Laporan dari studi yang disertakan', 'Reports of included studies'), identifiedOther: L('Rekaman teridentifikasi dari:', 'Records identified from:'),
      sIdent: L('Identifikasi', 'Identification'), sScreen: L('Skrining', 'Screening'), sIncl: L('Disertakan', 'Included') };
  }
  function prismaSvg() {
    const c = prismaCounts(), t = prismaLabels();
    c.pending = c.pendingTA + c.pendingFT; t.pending = L('Masih dalam skrining', 'Still being screened');
    return P.prisma(c, t, { other: c.otherSources.length > 0 });
  }

  // ---------------------------------------------------------------- report tab
  async function render(body) {
    const lead = M().can('lead'), pr = M().cfg('prisma'), outs = M().cfg('outcomes');
    body.innerHTML = `<div class="card"><div class="row wrap" style="justify-content:space-between;gap:8px"><b>${esc(L('Laporan review', 'Review report'))}</b>
        <div class="row wrap" style="gap:6px"><button class="btn" id="rpWord">${I('doc')} ${esc(L('Laporan Word (.docx)', 'Word report (.docx)'))}</button><button class="btn line" id="rpR">${I('code')} ${esc(L('Semua skrip R', 'All R scripts'))}</button><button class="btn line" id="rpRis">${I('dl')} ${esc(L('RIS studi disertakan', 'RIS of included studies'))}</button></div></div></div>
      <div class="card mt"><h3>${esc(L('Diagram alur PRISMA 2020', 'PRISMA 2020 flow diagram'))}</h3><div id="rpPrisma"></div>
        ${lead ? `<details class="mt"><summary class="small" style="cursor:pointer;font-weight:650">${esc(L('Angka tambahan (di luar aplikasi)', 'Extra numbers (outside the app)'))}</summary><form id="prF" class="mt"><div class="grid2">
          <div class="field"><label>${esc(L('Ditandai tidak layak oleh alat otomasi', 'Marked ineligible by automation tools'))}</label><input class="inp" type="number" min="0" name="automation" value="${esc(pr.automation)}"></div>
          <div class="field"><label>${esc(L('Dihapus sebelum skrining karena alasan lain', 'Removed before screening for other reasons'))}</label><input class="inp" type="number" min="0" name="removedOther" value="${esc(pr.removedOther)}"></div>
          <div class="field"><label>${esc(L('Laporan tidak berhasil diambil (tambahan)', 'Reports not retrieved (additional)'))}</label><input class="inp" type="number" min="0" name="notRetrieved" value="${esc(pr.notRetrieved)}"></div>
          <div class="field"><label>${esc(L('Metode lain (nama: jumlah, satu per baris)', 'Other methods (name: count, one per line)'))}</label><textarea class="inp" name="other" rows="2" placeholder="Citation searching: 4">${esc((pr.otherSources || []).map(x => x.name + ': ' + x.n).join('\n'))}</textarea></div></div>
          <button class="btn sm">${esc(L('Simpan', 'Save'))}</button></form></details>` : ''}</div>
      <div class="card mt"><h3>${esc(L('Karakteristik studi yang disertakan', 'Characteristics of included studies'))}</h3><div id="rpChar">${UI.loader()}</div></div>
      <div class="card mt"><h3>${esc(L('Ringkasan temuan (GRADE)', 'Summary of findings (GRADE)'))}</h3><div id="rpSof">${outs.length ? UI.loader() : `<p class="small muted">${esc(L('Tambahkan hasil (outcome) di Pengaturan.', 'Add outcomes in Settings.'))}</p>`}</div></div>
      <div class="card mt"><h3>${esc(L('Checklist PRISMA 2020', 'PRISMA 2020 checklist'))}</h3><div id="rpCheck"></div></div>`;
    const pf = $('#rpPrisma', body); pf.innerHTML = figHtml(prismaSvg(), 'PRISMA_2020'); bindFigs(pf);
    const f = $('#prF', body);
    if (f) f.onsubmit = async (e) => { e.preventDefault(); const fd = new FormData(f), other = String(fd.get('other') || '').split('\n').map(l => { const m = /^(.*?)[:=]\s*(\d+)\s*$/.exec(l.trim()); return m ? { name: m[1].trim(), n: Number(m[2]) } : null; }).filter(Boolean);
      try { await M().saveCfg('prisma', Object.assign(pr, { automation: Number(fd.get('automation')) || 0, removedOther: Number(fd.get('removedOther')) || 0, notRetrieved: Number(fd.get('notRetrieved')) || 0, otherSources: other })); render(body); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } };
    $('#rpRis', body).onclick = () => UI.download(M().fileName('ris').replace('.ris', '_included.ris'), new Blob([MetaRefs.toRIS(M().refList('included'))], { type: 'application/x-research-info-systems' }));
    $('#rpR', body).onclick = async () => { const parts = []; for (const o of outs) { const r = await MetaAnalysis.runSaved(o); if (r && r.studies.length) parts.push(rScript(r.src, r.studies, r.o)); } UI.download(M().fileName('R'), new Blob([parts.join('\n\n') || '# ' + L('Belum ada data hasil.', 'No outcome data yet.')], { type: 'text/plain' })); };
    $('#rpWord', body).onclick = () => word().catch(e => { console.error(e); UI.toast(ARSITU.errText(e), 'bad'); });
    checklist($('#rpCheck', body), lead);
    await characteristics($('#rpChar', body));
    if (outs.length) await sof($('#rpSof', body), lead);
  }
  async function characteristics(el) {
    const ex = M().cfg('extraction'), list = await M().extractions(), lab = M().labels(), inc = M().refList('included');
    const fields = []; ex.form.forEach(sec => sec.fields.forEach(f => { if (f.type !== 'textarea' || /intervention|comparator|intervensi|pembanding/i.test(f.label)) fields.push(f); }));
    const use = fields.slice(0, 7);
    el.innerHTML = inc.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${esc(L('Studi', 'Study'))}</th>${use.map(f => `<th>${esc(f.label)}</th>`).join('')}</tr></thead><tbody>${inc.map(r => { const e = M().finalEntry(list, r.id), d = (e && e.data && e.data.f) || {}; return `<tr><td><b>${esc(lab[r.id] || MetaRefs.label(r))}</b></td>${use.map(f => `<td class="wrapcell">${esc(d[f.id] || '')}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div>` : `<p class="small muted">${esc(L('Belum ada studi yang disertakan.', 'No included studies yet.'))}</p>`;
  }
  function controlRisk(r) {
    if (!r.res || r.src.kind !== 'binary') return NaN;
    let e = 0, n = 0; r.res.studies.forEach(s => { e += E.util.num(s.raw.e2); n += E.util.num(s.raw.n2); }); return n ? e / n : NaN;
  }
  async function sof(el, lead) {
    const outs = M().cfg('outcomes'), gr = M().cfg('grade'), design = M().cfg('protocol').design, rows = [];
    for (const o of outs) rows.push({ o, r: await MetaAnalysis.runSaved(o), g: Object.assign({ design: design === 'obs' ? 'obs' : 'rct' }, gr[o.id] || {}) });
    el.innerHTML = `<div class="tbl-wrap"><table class="tbl sof"><thead><tr><th>${esc(L('Hasil', 'Outcome'))}</th><th>${esc(L('Studi (peserta)', 'Studies (participants)'))}</th><th>${esc(L('Efek relatif [IK 95%]', 'Relative effect [95% CI]'))}</th><th>${esc(L('Efek absolut per 1000', 'Absolute effect per 1000'))}</th><th>${esc(L('Kepastian bukti', 'Certainty'))}</th>${lead ? '<th></th>' : ''}</tr></thead><tbody>
      ${rows.map(({ o, r, g }) => { const c = sofCells(o, r, g); return `<tr><td><b>${esc(o.name)}</b>${o.time ? `<div class="small muted">${esc(o.time)}</div>` : ''}</td><td>${esc(c.n)}</td><td>${esc(c.rel)}</td><td class="wrapcell small">${esc(c.abs)}</td><td><span class="chip" style="background:${c.col};color:#fff">${esc(c.cert)}</span>${g.notes ? `<div class="small muted">${esc(g.notes)}</div>` : ''}</td>${lead ? `<td><button class="btn sm line" data-g="${esc(o.id)}">${esc(L('Nilai', 'Rate'))}</button></td>` : ''}</tr>`; }).join('')}</tbody></table></div>
      <p class="small muted">${esc(L('Kepastian GRADE: tinggi, sedang, rendah, sangat rendah. Efek absolut memakai risiko kelompok kontrol gabungan dari studi.', 'GRADE certainty: high, moderate, low, very low. Absolute effects use the pooled control-group risk from the studies.'))}</p>`;
    $$('[data-g]', el).forEach(b => b.onclick = () => gradeDialog(outs.find(x => x.id === b.dataset.g), () => sof(el, lead)));
  }
  function sofCells(o, r, g) {
    const cert = T.GRADE.certainty.find(c => c[0] === T.GRADE.score(g)) || T.GRADE.certainty[0];
    const out = { n: '-', rel: '-', abs: '-', cert: L(cert[1], cert[2]), col: cert[3] };
    if (!r || r.error || !r.res) { if (r && r.dta) { out.n = r.dta.k + ''; out.rel = L('Sens ', 'Sens ') + nf(r.dta.sens.est) + ', ' + L('spes ', 'spec ') + nf(r.dta.spec.est); } if (r && r.nma) { out.n = r.nma.k + ''; out.rel = L('Lihat tabel liga', 'See league table'); } return out; }
    const m = r.o.model === 'fixed' ? r.res.fixed : r.res.random, b = (x) => E.back(r.o.measure, x, r.res.nHarm), np = r.res.studies.reduce((a, s) => a + (E.util.num(s.raw.n1) || 0) + (E.util.num(s.raw.n2) || 0) + (E.util.num(s.raw.n) || 0), 0);
    out.n = r.res.studies.length + (np ? ' (' + fmt.n(np) + ')' : '');
    out.rel = r.o.measure + ' ' + nf(b(m.est)) + ' [' + nf(b(m.lo)) + '; ' + nf(b(m.hi)) + ']';
    const cr = controlRisk(r);
    if (isFinite(cr) && ['RR', 'OR', 'PETO', 'RD'].indexOf(r.o.measure) >= 0) {
      const ratio = r.o.measure !== 'RD', a = E.absolute(r.o.measure, ratio ? Math.exp(m.est) : m.est, ratio ? Math.exp(m.lo) : m.lo, ratio ? Math.exp(m.hi) : m.hi, cr);
      out.abs = fmt.n(a.control) + L(' per 1000 (kontrol); ', ' per 1000 (control); ') + (a.diff >= 0 ? '+' : '') + fmt.n(a.diff) + ' [' + fmt.n(a.diffLo) + '; ' + fmt.n(a.diffHi) + ']';
    } else if (r.o.measure === 'MD' || r.o.measure === 'SMD') out.abs = r.o.measure + ' ' + nf(m.est) + ' [' + nf(m.lo) + '; ' + nf(m.hi) + ']';
    return out;
  }
  function gradeDialog(o, done) {
    const gr = M().cfg('grade'), g = Object.assign({ design: M().cfg('protocol').design === 'obs' ? 'obs' : 'rct' }, gr[o.id] || {});
    const sel = (key, levels) => `<select class="inp sm" name="${key}">${levels.map(l => `<option value="${l[0]}" ${String(g[key] || '0') === l[0] ? 'selected' : ''}>${esc(L(l[1], l[2]))}</option>`).join('')}</select>`;
    const sh = UI.sheet(`<form id="gF"><div class="field"><label>${esc(L('Titik awal', 'Starting point'))}</label><select class="inp" name="design"><option value="rct" ${g.design === 'rct' ? 'selected' : ''}>${esc(L('Uji acak (tinggi)', 'Randomised trials (high)'))}</option><option value="obs" ${g.design === 'obs' ? 'selected' : ''}>${esc(L('Observasional (rendah)', 'Observational (low)'))}</option></select></div>
      <h4>${esc(L('Turunkan karena', 'Downgrade for'))}</h4>${T.GRADE.down.map(d => `<div class="row" style="justify-content:space-between;margin-bottom:6px"><span>${esc(L(d[1], d[2]))}</span>${sel(d[0], T.GRADE.downLevels)}</div>`).join('')}
      <h4 class="mt">${esc(L('Naikkan karena (terutama studi observasional)', 'Upgrade for (mainly observational studies)'))}</h4>${T.GRADE.up.map(d => `<div class="row" style="justify-content:space-between;margin-bottom:6px"><span>${esc(L(d[1], d[2]))}</span>${sel(d[0], T.GRADE.upLevels)}</div>`).join('')}
      <div class="field mt"><label>${esc(L('Catatan kaki / alasan', 'Footnotes / reasons'))}</label><textarea class="inp" name="notes" rows="3">${esc(g.notes || '')}</textarea></div>
      <div class="small" id="gRes"></div><button class="btn block mt">${esc(L('Simpan', 'Save'))}</button></form>`, { title: 'GRADE: ' + o.name, wide: true });
    const f = $('#gF', sh), calc = () => { const fd = new FormData(f), x = {}; fd.forEach((v, k) => { x[k] = v; }); const c = T.GRADE.certainty.find(c2 => c2[0] === T.GRADE.score(x)); $('#gRes', sh).innerHTML = esc(L('Kepastian: ', 'Certainty: ')) + `<b style="color:${c[3]}">${esc(L(c[1], c[2]))}</b>`; return x; };
    f.onchange = calc; calc();
    f.onsubmit = async (e) => { e.preventDefault(); const x = calc(); gr[o.id] = x; try { await M().saveCfg('grade', gr); sh.close(); done(); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } };
  }
  function checklist(el, lead) {
    const ck = M().cfg('checklist');
    let sec = '';
    el.innerHTML = `<div class="tbl-wrap"><table class="tbl check"><thead><tr><th>${esc(L('Item', 'Item'))}</th><th>${esc(L('Lokasi dilaporkan', 'Location reported'))}</th><th></th></tr></thead><tbody>${T.PRISMA.map(it => {
      const head = it[0] !== sec ? `<tr class="grp"><td colspan="3">${esc(L(T.PRISMA_SECTIONS[it[0]][0], T.PRISMA_SECTIONS[it[0]][1]))}</td></tr>` : ''; sec = it[0];
      const v = ck[it[1]] || {};
      return head + `<tr><td><b>${esc(it[1])}. ${esc(L(it[2], it[3]))}</b><div class="small muted">${esc(L(it[4], it[5]))}</div></td><td><input class="inp sm" data-loc="${esc(it[1])}" value="${esc(v.loc || '')}" placeholder="${esc(L('mis. Metode, hal. 5', 'e.g. Methods, p. 5'))}" ${lead ? '' : 'disabled'}></td><td><input type="checkbox" data-ok="${esc(it[1])}" ${v.ok ? 'checked' : ''} ${lead ? '' : 'disabled'}></td></tr>`;
    }).join('')}</tbody></table></div>${lead ? `<div class="row mt" style="gap:8px"><button class="btn sm" id="ckSave">${esc(L('Simpan checklist', 'Save checklist'))}</button><span class="small muted">${esc(L('Sumber: Page MJ, et al. BMJ 2021;372:n71.', 'Source: Page MJ, et al. BMJ 2021;372:n71.'))}</span></div>` : ''}`;
    const sv = $('#ckSave', el); if (sv) sv.onclick = async () => { const o = {}; T.PRISMA.forEach(it => { o[it[1]] = { loc: $(`[data-loc="${it[1]}"]`, el).value, ok: $(`[data-ok="${it[1]}"]`, el).checked }; }); try { await M().saveCfg('checklist', o); UI.toast(L('Checklist disimpan', 'Checklist saved'), 'ok'); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); } };
  }

  // ---------------------------------------------------------------- Word report
  async function word() {
    UI.toast(L('Menyusun laporan', 'Building the report'));
    const S = M().S, pr = M().cfg('protocol'), sc = M().cfg('screening'), ex = M().cfg('extraction'), rb = M().cfg('rob'), outs = M().cfg('outcomes'), c = prismaCounts(), lab = M().labels(), blocks = [];
    const date = fmt.date(new Date().toISOString());
    blocks.push({ type: 'heading', level: 1, text: L('Metode', 'Methods') });
    const srcs = (S.state.imports || []).map(i => (i.source || '?') + ' (' + fmt.date(i.searchDate || i.at) + ')');
    blocks.push({ type: 'para', text: L('Pencarian dilakukan di ', 'Searches were run in ') + (srcs.length ? srcs.join(', ') : '-') + '. ' + L('Rekaman diimpor ke ARsitu Meta dan duplikat dihapus berdasarkan DOI, PMID, dan kemiripan judul. ', 'Records were imported into ARsitu Meta and duplicates removed by DOI, PMID and title similarity. ') +
      L('Judul dan abstrak diskrining oleh ', 'Titles and abstracts were screened by ') + sc.reviewersTA + L(' reviewer secara independen, dan full-text oleh ', ' reviewers independently, and full texts by ') + sc.reviewersFT + L(' reviewer; perbedaan diselesaikan oleh reviewer utama. ', ' reviewers; disagreements were resolved by the lead reviewer. ') +
      L('Data diekstraksi oleh ', 'Data were extracted by ') + ex.reviewers + L(' reviewer dengan formulir terstandar. Risiko bias dinilai dengan ', ' reviewers with a standard form. Risk of bias was assessed with ') + T.ROB[rb.tool].name + ' (' + T.ROB[rb.tool].ref + '). ' +
      L('Meta-analisis dilakukan dengan ARsitu Meta (Harjana & Primayuni, 2026) memakai model efek acak dengan estimator τ² REML kecuali disebutkan lain; heterogenitas dinilai dengan Q, I², τ², dan interval prediksi; bias publikasi dengan funnel plot, uji Egger, dan trim-and-fill.', 'Meta-analyses used ARsitu Meta (Harjana & Primayuni, 2026) with random-effects models and the REML τ² estimator unless stated otherwise; heterogeneity was assessed with Q, I², τ² and prediction intervals; publication bias with funnel plots, Egger\'s test and trim-and-fill.') });
    blocks.push({ type: 'heading', level: 1, text: L('Hasil', 'Results') });
    blocks.push({ type: 'para', text: L('Pencarian menghasilkan ', 'The search yielded ') + fmt.n(c.sources.reduce((a, s) => a + s.n, 0)) + L(' rekaman; ', ' records; ') + fmt.n(c.duplicates) + L(' duplikat dihapus dan ', ' duplicates were removed and ') + fmt.n(c.screened) + L(' rekaman diskrining. ', ' records screened. ') + fmt.n(c.assessed) + L(' laporan full-text dinilai dan ', ' full-text reports were assessed and ') + fmt.n(c.included) + L(' studi disertakan (Gambar 1).', ' studies were included (Figure 1).') });
    const pimg = await pngBytes(prismaSvg(), 2); blocks.push({ type: 'image', png: pimg.png, width: pimg.width, height: pimg.height, caption: L('Gambar 1. Diagram alur PRISMA 2020', 'Figure 1. PRISMA 2020 flow diagram') });
    // characteristics
    const list = await M().extractions(), fields = []; ex.form.forEach(sec2 => sec2.fields.forEach(f => { if (f.type !== 'textarea') fields.push(f); }));
    const inc = M().refList('included'), use = fields.slice(0, 6);
    if (inc.length) blocks.push({ type: 'table', caption: L('Tabel 1. Karakteristik studi yang disertakan', 'Table 1. Characteristics of included studies'), cols: [L('Studi', 'Study')].concat(use.map(f => f.label)), rows: inc.map(r => { const e = M().finalEntry(list, r.id), d = (e && e.data && e.data.f) || {}; return [lab[r.id] || MetaRefs.label(r)].concat(use.map(f => String(d[f.id] || ''))); }) });
    // risk of bias figures
    const robs = await M().robs(), tools = {}; inc.forEach(r => { const items = robs.filter(x => x.id === r.id); const t = items.length ? items.sort((a, b) => String(b.at).localeCompare(String(a.at)))[0].tool : rb.tool; (tools[t] = tools[t] || []).push(r); });
    let fig = 2;
    for (const t of Object.keys(tools)) {
      const studies = tools[t].map(r => { const f = MetaExtract.final(robs, r.id, t); return f ? { label: lab[r.id] || MetaRefs.label(r), j: f.data.j || {}, overall: f.data.overall || T.ROB[t].overall(f.data.j || {}) } : null; }).filter(Boolean);
      if (!studies.length) continue;
      const doms = T.ROB[t].domains.map((d, i) => ({ id: d.id, short: 'D' + (i + 1), full: L(d.id_, d.en) })), im = await pngBytes(P.robTraffic(studies, doms, T.JUDGE, ARSITU.lang()), 2);
      blocks.push({ type: 'image', png: im.png, width: im.width, height: im.height, caption: L('Gambar ', 'Figure ') + (fig++) + '. ' + L('Risiko bias (', 'Risk of bias (') + T.ROB[t].name + ')' });
    }
    // outcomes
    const sofRows = [], gr = M().cfg('grade');
    for (const o of outs) {
      const r = await MetaAnalysis.runSaved(o); if (!r || !r.studies.length) continue;
      blocks.push({ type: 'heading', level: 2, text: o.name });
      if (r.error) { blocks.push({ type: 'para', text: L('Analisis tidak dapat dijalankan: ', 'The analysis could not be run: ') + r.error }); continue; }
      if (r.res) {
        blocks.push({ type: 'para', text: r.text });
        const im = await pngBytes(r.forest, 2); blocks.push({ type: 'image', png: im.png, width: im.width, height: im.height, caption: L('Gambar ', 'Figure ') + (fig++) + '. ' + L('Forest plot: ', 'Forest plot: ') + o.name });
      } else if (r.dta) blocks.push({ type: 'para', text: L('Sensitivitas gabungan ', 'Pooled sensitivity ') + nf(r.dta.sens.est, 3) + ' [' + nf(r.dta.sens.lo, 3) + '; ' + nf(r.dta.sens.hi, 3) + '], ' + L('spesifisitas ', 'specificity ') + nf(r.dta.spec.est, 3) + ' [' + nf(r.dta.spec.lo, 3) + '; ' + nf(r.dta.spec.hi, 3) + '] (' + r.dta.k + L(' studi, model bivariat).', ' studies, bivariate model).') });
      else if (r.nma) blocks.push({ type: 'para', text: L('Network meta-analysis: ', 'Network meta-analysis: ') + r.nma.treatments.length + L(' perlakuan, ', ' treatments, ') + r.nma.k + L(' studi. P-score: ', ' studies. P-scores: ') + r.nma.treatments.map((t2, i) => t2 + ' ' + nf(r.nma[r.o.model === 'fixed' ? 'fixed' : 'random'].pscore[i])).join(', ') + '.' });
      const cc = sofCells(o, r, Object.assign({ design: pr.design === 'obs' ? 'obs' : 'rct' }, gr[o.id] || {})); sofRows.push([o.name, cc.n, cc.rel, cc.abs, cc.cert]);
    }
    if (sofRows.length) blocks.push({ type: 'table', caption: L('Ringkasan temuan (GRADE)', 'Summary of findings (GRADE)'), cols: [L('Hasil', 'Outcome'), L('Studi (peserta)', 'Studies (participants)'), L('Efek relatif', 'Relative effect'), L('Efek absolut per 1000', 'Absolute effect per 1000'), L('Kepastian', 'Certainty')], rows: sofRows });
    // checklist and references
    const ck = M().cfg('checklist');
    blocks.push({ type: 'heading', level: 1, text: L('Checklist PRISMA 2020', 'PRISMA 2020 checklist') });
    blocks.push({ type: 'table', cols: [L('Item', 'Item'), L('Lokasi', 'Location')], rows: T.PRISMA.map(it => [it[1] + '. ' + L(it[2], it[3]), (ck[it[1]] || {}).loc || '']) });
    blocks.push({ type: 'heading', level: 1, text: L('Studi yang disertakan', 'Included studies') });
    blocks.push({ type: 'bullets', items: inc.map(r => [r.penulis, '(' + (r.tahun || 'n.d.') + ').', r.judul + '.', r.jurnal, r.doi ? 'https://doi.org/' + r.doi : ''].filter(Boolean).join(' ')) });
    blocks.push({ type: 'para', style: 'Note', text: L('Dibuat dengan ARsitu Meta, ', 'Made with ARsitu Meta, ') + date + '. Harjana, N. P. A., & Primayuni, N. L. P. R. (2026). ARsitu (v1.2.0). Zenodo. https://doi.org/' + (ARSITU.config.doi || '10.5281/zenodo.24861373') });
    const bytes = PJQ.docx.build({ title: pr.title || S.project.name, subtitle: L('Laporan systematic review', 'Systematic review report') + ' · ' + date, creator: 'ARsitu Meta', lang: ARSITU.lang(), footer: 'ARsitu Meta', blocks });
    UI.download(M().fileName('docx'), new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
    ARSITU.log('report', 'docx', 'meta');
  }

  // ---------------------------------------------------------------- R scripts (reproduce the analysis outside ARsitu)
  function rq(s) { return '"' + String(s === undefined || s === null ? '' : s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"'; }
  function rv(a) { return 'c(' + a.map(x => { const n = E.util.num(x); return isFinite(n) ? String(n) : 'NA'; }).join(', ') + ')'; }
  function rScript(src, studies, o) {
    const k = src.kind, name = src.name, head = '# ARsitu Meta: ' + name + '\n# ' + L('Dibuat ', 'Made ') + new Date().toISOString().slice(0, 10) + L('. Jalankan di R/RStudio untuk mereproduksi analisis.', '. Run in R/RStudio to reproduce the analysis.') + '\n';
    if (k === 'dta') return head + 'library(mada)\n' + `dat <- data.frame(study = c(${studies.map(s => rq(s.label)).join(', ')}),\n  TP = ${rv(studies.map(s => s.tp))}, FP = ${rv(studies.map(s => s.fp))}, FN = ${rv(studies.map(s => s.fn))}, TN = ${rv(studies.map(s => s.tn))})\n` +
      'fit <- reitsma(dat)\nsummary(fit)\nplot(fit, sroclwd = 2, main = "SROC")\npoints(fpr(dat), sens(dat), pch = 1)\n';
    if (T.OUTCOME_KINDS[k].arms) {
      const bin = k === 'nma_binary';
      return head + 'library(netmeta)\n' + `arms <- data.frame(study = c(${studies.map(s => rq(s.study)).join(', ')}), treatment = c(${studies.map(s => rq(s.treatment)).join(', ')}),\n` +
        (bin ? `  event = ${rv(studies.map(s => s.e))}, n = ${rv(studies.map(s => s.n))})\npw <- pairwise(treat = treatment, event = event, n = n, studlab = study, data = arms, sm = ${rq(o.measure)})\n` : `  mean = ${rv(studies.map(s => s.m))}, sd = ${rv(studies.map(s => s.sd))}, n = ${rv(studies.map(s => s.n))})\npw <- pairwise(treat = treatment, mean = mean, sd = sd, n = n, studlab = study, data = arms, sm = ${rq(o.measure)})\n`) +
        `net <- netmeta(pw, common = TRUE, random = TRUE${o.ref ? ', reference.group = ' + rq(o.ref) : ''})\nsummary(net)\nnetgraph(net)\nnetleague(net)\nnetrank(net, small.values = ${o.smallBetter === false ? '"undesirable"' : '"desirable"'})\ndecomp.design(net)\n`;
    }
    const lab = `study = c(${studies.map(s => rq(s.label)).join(', ')})`;
    let dat = '', es = '';
    if (k === 'binary') { dat = `dat <- data.frame(${lab},\n  ai = ${rv(studies.map(s => s.e1))}, n1i = ${rv(studies.map(s => s.n1))}, ci = ${rv(studies.map(s => s.e2))}, n2i = ${rv(studies.map(s => s.n2))})\n`; es = `dat <- escalc(measure = ${rq(o.measure === 'PETO' ? 'PETO' : o.measure)}, ai = ai, n1i = n1i, ci = ci, n2i = n2i, data = dat)\n`; }
    else if (k === 'continuous') { dat = `dat <- data.frame(${lab},\n  m1i = ${rv(studies.map(s => s.m1))}, sd1i = ${rv(studies.map(s => s.sd1))}, n1i = ${rv(studies.map(s => s.n1))}, m2i = ${rv(studies.map(s => s.m2))}, sd2i = ${rv(studies.map(s => s.sd2))}, n2i = ${rv(studies.map(s => s.n2))})\n`; es = `dat <- escalc(measure = ${rq(o.measure)}, m1i = m1i, sd1i = sd1i, n1i = n1i, m2i = m2i, sd2i = sd2i, n2i = n2i, data = dat)\n`; }
    else if (k === 'proportion') { dat = `dat <- data.frame(${lab}, xi = ${rv(studies.map(s => s.e))}, ni = ${rv(studies.map(s => s.n))})\n`; es = `dat <- escalc(measure = ${rq(o.measure)}, xi = xi, ni = ni, data = dat)\n`; }
    else if (k === 'correlation') { dat = `dat <- data.frame(${lab}, ri = ${rv(studies.map(s => s.r))}, ni = ${rv(studies.map(s => s.n))})\n`; es = 'dat <- escalc(measure = "ZCOR", ri = ri, ni = ni, data = dat)\n'; }
    else if (k === 'mean') { dat = `dat <- data.frame(${lab}, mi = ${rv(studies.map(s => s.m))}, sdi = ${rv(studies.map(s => s.sd))}, ni = ${rv(studies.map(s => s.n))})\n`; es = 'dat <- escalc(measure = "MN", mi = mi, sdi = sdi, ni = ni, data = dat)\n'; }
    else {
      const ratio = !!E.MEASURES[o.measure].ratio, rows = E.effect(studies, o.measure);
      dat = `dat <- data.frame(${lab},\n  yi = ${rv(rows.map(r => r.yi))}, vi = ${rv(rows.map(r => r.vi))})   # ${ratio ? L('skala log', 'log scale') : ''}\n`;
    }
    const method = o.model === 'fixed' ? 'EE' : o.method;
    const mh = o.model === 'fixed' && o.mh && k === 'binary' && o.measure !== 'PETO' ? `res_mh <- rma.mh(ai = ai, n1i = n1i, ci = ci, n2i = n2i, data = dat, measure = ${rq(o.measure)})\nres_mh\n` : '';
    const back = E.MEASURES[o.measure].ratio ? ', atransf = exp' : o.measure === 'PLO' ? ', transf = transf.ilogit' : o.measure === 'PFT' ? ', transf = transf.ipft.hm, targs = list(ni = dat$ni)' : o.measure === 'ZCOR' ? ', transf = transf.ztor' : '';
    return head + 'library(metafor)\n' + dat + es +
      `res <- rma(yi, vi, data = dat, method = ${rq(method)}${o.hksj ? ', test = "knha"' : ''}, slab = study)\nsummary(res)\nconfint(res)\npredict(res${E.MEASURES[o.measure].ratio ? ', transf = exp' : ''})\n` + mh +
      `forest(res${back}, header = TRUE)\nfunnel(res)\nregtest(res, model = "lm")   # Egger\nranktest(res)               # Begg\ntrimfill(res)\nleave1out(res)\ncumul(res, order = order(dat$study))\nbaujat(res)\n`;
  }
  return { render, figHtml, bindFigs, png, prismaSvg, prismaCounts, rScript };
})();
