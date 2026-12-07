/*
 * ARsitu Meta: data extraction (form designer, outcomes, per-reviewer entries, consensus, converters) and
 * risk-of-bias assessment (RoB 2, ROBINS-I, QUADAS-2, NOS, JBI) with traffic-light and summary plots.
 */
const MetaExtract = (() => {
  const T = MetaTools, M = () => Meta;
  const uid = (p) => p + Math.random().toString(36).slice(2, 9);
  const KIND = (k) => T.OUTCOME_KINDS[k] || T.OUTCOME_KINDS.binary;

  // ---------------------------------------------------------------- settings: form designer and outcomes
  function settingsForm(el, lead) {
    const ex = M().cfg('extraction'), outs = M().cfg('outcomes');
    let form = JSON.parse(JSON.stringify(ex.form)), outcomes = JSON.parse(JSON.stringify(outs));
    function draw() {
      el.innerHTML = `<div class="field"><label>${esc(L('Ekstraktor per studi', 'Extractors per study'))}</label><select class="inp" id="exN" style="width:auto" ${lead ? '' : 'disabled'}>${[1, 2].map(n => `<option ${Number(ex.reviewers) === n ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <div class="help">${esc(L('Dua ekstraktor independen dianjurkan untuk data hasil; reviewer utama lalu membuat entri konsensus.', 'Two independent extractors are recommended for outcome data; the lead reviewer then makes the consensus entry.'))}</div></div>
        <h4>${esc(L('Hasil (outcome) yang dianalisis', 'Outcomes to analyse'))}</h4>
        <div class="list flat">${outcomes.map((o, i) => `<div class="li"><div class="grow"><b>${esc(o.name)}</b><div class="small muted">${esc(L(KIND(o.kind).label[0], KIND(o.kind).label[1]))} · ${esc(o.measure)}${o.time ? ' · ' + esc(o.time) : ''}</div></div>${lead ? `<button class="ibtn sm" data-oe="${i}">${I('edit')}</button><button class="ibtn sm" data-od="${i}">${I('trash')}</button>` : ''}</div>`).join('') || `<div class="small muted">${esc(L('Belum ada hasil. Tambahkan setiap hasil yang akan dimeta-analisis (mis. Tekanan darah sistolik, kontinu, MD).', 'No outcomes yet. Add each outcome to meta-analyse (e.g. Systolic blood pressure, continuous, MD).'))}</div>`}</div>
        ${lead ? `<button class="btn sm line mt" id="oAdd">${I('plus')} ${esc(L('Tambah hasil', 'Add outcome'))}</button>` : ''}
        <h4 class="mt2">${esc(L('Formulir karakteristik studi', 'Study characteristics form'))}</h4>
        ${form.map((sec, si) => `<div class="fsec"><div class="row"><b class="grow">${esc(sec.label)}</b>${lead ? `<button class="ibtn sm" data-sr="${si}" title="${esc(L('Ganti nama', 'Rename'))}">${I('edit')}</button><button class="ibtn sm" data-sd="${si}">${I('trash')}</button>` : ''}</div>
          <div class="chips">${sec.fields.map((f, fi) => `<span class="fchip on">${esc(f.label)} <small>${esc(f.type)}</small>${lead ? ` <button class="x" data-fd="${si}:${fi}" aria-label="x">${I('x')}</button>` : ''}</span>`).join('')}${lead ? `<button class="fchip" data-fa="${si}">${I('plus')} ${esc(L('kolom', 'field'))}</button>` : ''}</div></div>`).join('')}
        ${lead ? `<div class="row wrap mt" style="gap:8px"><button class="btn sm line" id="sAdd">${I('plus')} ${esc(L('Bagian baru', 'New section'))}</button><button class="btn sm" id="exSave">${esc(L('Simpan formulir', 'Save form'))}</button></div>` : ''}`;
      if (!lead) return;
      $('#oAdd', el).onclick = () => outcomeDialog(null, (o) => { outcomes.push(o); saveOut(); });
      $$('[data-oe]', el).forEach(b => b.onclick = () => outcomeDialog(outcomes[b.dataset.oe], (o) => { outcomes[b.dataset.oe] = o; saveOut(); }));
      $$('[data-od]', el).forEach(b => b.onclick = async () => { if (await UI.confirm(L('Hapus hasil ', 'Delete outcome ') + outcomes[b.dataset.od].name + L('? Data yang sudah diekstraksi tetap tersimpan.', '? Data already extracted are kept.'), L('Hapus', 'Delete'), true)) { outcomes.splice(Number(b.dataset.od), 1); saveOut(); } });
      $('#sAdd', el).onclick = async () => { const n = await UI.prompt(L('Bagian baru', 'New section'), L('Nama bagian', 'Section name'), ''); if (n) { form.push({ id: uid('s'), label: n, fields: [] }); draw(); } };
      $$('[data-sr]', el).forEach(b => b.onclick = async () => { const n = await UI.prompt(L('Ganti nama', 'Rename'), L('Nama bagian', 'Section name'), form[b.dataset.sr].label); if (n) { form[b.dataset.sr].label = n; draw(); } });
      $$('[data-sd]', el).forEach(b => b.onclick = () => { form.splice(Number(b.dataset.sd), 1); draw(); });
      $$('[data-fd]', el).forEach(b => b.onclick = () => { const [si, fi] = b.dataset.fd.split(':').map(Number); form[si].fields.splice(fi, 1); draw(); });
      $$('[data-fa]', el).forEach(b => b.onclick = () => fieldDialog((f) => { form[b.dataset.fa].fields.push(f); draw(); }));
      $('#exSave', el).onclick = async () => { try { await M().saveCfg('extraction', { reviewers: Number($('#exN', el).value), form }); UI.toast(L('Formulir disimpan', 'Form saved'), 'ok'); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); } };
    }
    async function saveOut() { try { await M().saveCfg('outcomes', outcomes); UI.toast(L('Hasil disimpan', 'Outcomes saved'), 'ok'); draw(); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); } }
    draw();
  }
  function outcomeDialog(o, done) {
    o = o || { id: uid('o'), name: '', kind: 'binary', measure: 'RR', time: '', lowerBetter: true, labelI: L('Intervensi', 'Intervention'), labelC: L('Kontrol', 'Control') };
    const sh = UI.sheet(`<form id="oF"><div class="field"><label>${esc(L('Nama hasil', 'Outcome name'))}</label><input class="inp" name="name" required value="${esc(o.name)}" placeholder="${esc(L('mis. Mortalitas 30 hari', 'e.g. 30-day mortality'))}"></div>
      <div class="grid2"><div class="field"><label>${esc(L('Jenis data', 'Data type'))}</label><select class="inp" name="kind">${Object.keys(T.OUTCOME_KINDS).map(k => `<option value="${k}" ${o.kind === k ? 'selected' : ''}>${esc(L(T.OUTCOME_KINDS[k].label[0], T.OUTCOME_KINDS[k].label[1]))}</option>`).join('')}</select></div>
      <div class="field"><label>${esc(L('Ukuran efek', 'Effect measure'))}</label><select class="inp" name="measure"></select></div></div>
      <div class="grid2"><div class="field"><label>${esc(L('Waktu pengukuran (opsional)', 'Time point (optional)'))}</label><input class="inp" name="time" value="${esc(o.time || '')}"></div>
      <div class="field"><label>${esc(L('Arah', 'Direction'))}</label><select class="inp" name="lowerBetter"><option value="1" ${o.lowerBetter !== false ? 'selected' : ''}>${esc(L('Nilai lebih kecil lebih baik', 'Lower is better'))}</option><option value="0" ${o.lowerBetter === false ? 'selected' : ''}>${esc(L('Nilai lebih besar lebih baik', 'Higher is better'))}</option></select></div></div>
      <div class="grid2"><div class="field"><label>${esc(L('Label kelompok intervensi', 'Intervention group label'))}</label><input class="inp" name="labelI" value="${esc(o.labelI || '')}"></div><div class="field"><label>${esc(L('Label kelompok kontrol', 'Control group label'))}</label><input class="inp" name="labelC" value="${esc(o.labelC || '')}"></div></div>
      <button class="btn block">${esc(L('Simpan', 'Save'))}</button></form>`, { title: L('Hasil (outcome)', 'Outcome') });
    const f = $('#oF', sh), fill = () => { const k = KIND(f.kind.value); f.measure.innerHTML = k.measures.map(m => `<option value="${m}" ${o.measure === m ? 'selected' : ''}>${m === 'DTA' ? L('Akurasi diagnostik (bivariat)', 'Diagnostic accuracy (bivariate)') : esc(m + ': ' + ((MetaEngine.MEASURES[m] || {}).label || ''))}</option>`).join(''); };
    fill(); f.kind.onchange = fill;
    f.onsubmit = (e) => { e.preventDefault(); const fd = new FormData(f); done(Object.assign({}, o, { name: fd.get('name'), kind: fd.get('kind'), measure: fd.get('measure'), time: fd.get('time'), lowerBetter: fd.get('lowerBetter') === '1', labelI: fd.get('labelI'), labelC: fd.get('labelC') })); sh.close(); };
  }
  function fieldDialog(done) {
    const sh = UI.sheet(`<form id="fF"><div class="field"><label>${esc(L('Label kolom', 'Field label'))}</label><input class="inp" name="label" required></div>
      <div class="field"><label>${esc(L('Jenis', 'Type'))}</label><select class="inp" name="type"><option value="text">${esc(L('Teks singkat', 'Short text'))}</option><option value="textarea">${esc(L('Paragraf', 'Paragraph'))}</option><option value="number">${esc(L('Angka', 'Number'))}</option><option value="select">${esc(L('Pilihan', 'Choice'))}</option></select></div>
      <div class="field"><label>${esc(L('Pilihan (satu per baris, untuk jenis Pilihan)', 'Options (one per line, for Choice)'))}</label><textarea class="inp" name="options" rows="3"></textarea></div><button class="btn block">${esc(L('Tambah', 'Add'))}</button></form>`, { title: L('Kolom baru', 'New field') });
    $('#fF', sh).onsubmit = (e) => { e.preventDefault(); const fd = new FormData(e.target); done({ id: uid('f'), label: fd.get('label'), type: fd.get('type'), options: String(fd.get('options') || '').split('\n').map(x => x.trim()).filter(Boolean) }); sh.close(); };
  }

  // ---------------------------------------------------------------- extraction tab
  async function extraction(body) {
    const S = M().S, list = await M().extractions(true), inc = M().refList('included'), lab = M().labels(), meE = M().me(), ex = M().cfg('extraction'), outs = M().cfg('outcomes');
    body.innerHTML = `<div class="card"><div class="row wrap" style="justify-content:space-between"><div><b>${esc(L('Ekstraksi data', 'Data extraction'))}</b><div class="small muted">${fmt.n(inc.length)} ${esc(L('studi disertakan', 'included studies'))} · ${esc(ex.reviewers + L(' ekstraktor per studi', ' extractors per study'))} · ${fmt.n(outs.length)} ${esc(L('hasil', 'outcomes'))}</div></div>
      <div class="row wrap" style="gap:6px"><button class="btn sm line" id="exConv">${I('fx')} ${esc(L('Konversi data', 'Data converters'))}</button><button class="btn sm line" id="exCsv">${I('dl')} CSV</button></div></div>
      ${!outs.length ? `<div class="small mt" style="color:var(--warn)">${esc(L('Tambahkan hasil (outcome) di Pengaturan agar data hasil bisa diekstraksi.', 'Add outcomes in Settings so outcome data can be extracted.'))} <a href="#/p/${esc(S.project.id)}/pengaturan">${esc(L('Pengaturan', 'Settings'))}</a></div>` : ''}</div>
      <div class="list mt">${inc.map(r => { const mine = list.find(x => x.id === r.id && x.who === meE), cons = list.find(x => x.id === r.id && x.who === '_konsensus'), others = list.filter(x => x.id === r.id && x.who !== '_konsensus').length;
        return `<div class="li" data-id="${esc(r.id)}"><div class="grow"><div class="li-t">${esc(lab[r.id] || MetaRefs.label(r))}</div><div class="li-s">${esc(r.judul)}</div></div>
          <span class="chip ${mine ? (mine.status === 'done' ? 'ok' : 'warn') : 'gray'}">${esc(mine ? (mine.status === 'done' ? L('saya: selesai', 'me: done') : L('saya: draf', 'me: draft')) : L('saya: belum', 'me: not yet'))}</span>
          ${ex.reviewers > 1 ? `<span class="chip ${cons ? 'ok' : others >= 2 ? 'warn' : 'gray'}">${esc(cons ? L('konsensus', 'consensus') : others + ' ' + L('entri', 'entries'))}</span>` : ''}${I('chev', 'chev')}</div>`; }).join('') || `<div class="li">${UI.empty(L('Belum ada studi yang disertakan. Selesaikan skrining full-text dulu.', 'No included studies yet. Finish full-text screening first.'), 'table')}</div>`}</div>`;
    $$('.li[data-id]', body).forEach(li => li.onclick = () => editor(li.dataset.id, () => extraction(body)));
    $('#exConv', body).onclick = converters;
    $('#exCsv', body).onclick = () => {
      const fields = []; ex.form.forEach(sec => sec.fields.forEach(f => fields.push(f)));
      const rows = [];
      inc.forEach(r => {
        const e = M().finalEntry(list, r.id), d = (e && e.data) || {}, base = { label: lab[r.id], title: r.judul, year: r.tahun, doi: r.doi };
        fields.forEach(f => { base[f.label] = (d.f || {})[f.id]; });
        const any = outs.some(o => ((d.o || {})[o.id] || []).length);
        if (!any) rows.push(base);
        outs.forEach(o => ((d.o || {})[o.id] || []).forEach(x => { const row = Object.assign({}, base, { outcome: o.name, comparison: x.label || '', subgroup: x.group || '' }); (KIND(o.kind).fields || KIND(o.kind).arms).forEach(fl => { row[fl[2]] = x[fl[0]]; }); if (x.treatment) row.treatment = x.treatment; rows.push(row); }));
      });
      const cols = []; rows.forEach(r => Object.keys(r).forEach(k => { if (cols.indexOf(k) < 0) cols.push(k); }));
      UI.download(M().fileName('csv').replace('.csv', '_extraction.csv'), new Blob([MetaRefs.toCSV(rows, cols.map(c => [c, c]))], { type: 'text/csv' }));
    };
  }
  function editor(id, after) {
    const S = M().S, r = S.refs.get(id), lead = M().can('lead'), canEdit = M().can('vote'), ex = M().cfg('extraction'), outs = M().cfg('outcomes'), meE = M().me();
    const list = S.ext, mine = list.find(x => x.id === id && x.who === meE), cons = list.find(x => x.id === id && x.who === '_konsensus'), entries = list.filter(x => x.id === id && x.who !== '_konsensus');
    let mode = ex.reviewers > 1 && lead && (cons || entries.length >= 2) ? 'consensus' : 'mine';
    let data = JSON.parse(JSON.stringify((mode === 'consensus' ? (cons || entries[0]) : (mine || (ex.reviewers === 1 ? cons : null)) || { data: {} }).data || {}));
    const sh = UI.sheet(`<div id="edBody"></div>`, { title: (M().labels()[id] || MetaRefs.label(r)), wide: true });
    function draw() {
      data.f = data.f || {}; data.o = data.o || {};
      const ro = !canEdit;
      $('#edBody', sh).innerHTML = `<div class="small muted">${esc(r.judul)}</div>
        ${ex.reviewers > 1 && lead ? `<div class="seg mt" id="edMode"><button type="button" data-m="mine" class="${mode === 'mine' ? 'on' : ''}">${esc(L('Entri saya', 'My entry'))}</button><button type="button" data-m="consensus" class="${mode === 'consensus' ? 'on' : ''}">${esc(L('Konsensus', 'Consensus'))} (${entries.length} ${esc(L('entri', 'entries'))})</button></div>` : ''}
        ${mode === 'consensus' && entries.length ? `<div class="row wrap mt" style="gap:6px"><span class="small">${esc(L('Salin dari:', 'Copy from:'))}</span>${entries.map((e, i) => `<button class="btn sm line" data-copy="${i}">${esc(e.who)}${e.status === 'done' ? ' ✓' : ''}</button>`).join('')}</div>` : ''}
        ${ex.form.map(sec => `<h4 class="mt">${esc(sec.label)}</h4><div class="grid2">${sec.fields.map(f => fieldHtml(f, data.f[f.id], ro, mode === 'consensus' ? entries.map(e => ((e.data || {}).f || {})[f.id]) : null)).join('')}</div>`).join('')}
        ${outs.map(o => outcomeHtml(o, data.o[o.id] || [], ro)).join('')}
        ${canEdit ? `<div class="row wrap mt2" style="gap:8px"><button class="btn line grow" id="edDraft">${esc(L('Simpan draf', 'Save draft'))}</button><button class="btn grow" id="edDone">${I('check')} ${esc(mode === 'consensus' ? L('Simpan konsensus', 'Save consensus') : L('Simpan, selesai', 'Save as done'))}</button></div>` : ''}`;
      $$('[data-m]', sh).forEach(b => b.onclick = () => { mode = b.dataset.m; data = JSON.parse(JSON.stringify(((mode === 'consensus' ? (cons || entries[0]) : mine) || { data: {} }).data || {})); draw(); });
      $$('[data-copy]', sh).forEach(b => b.onclick = () => { data = JSON.parse(JSON.stringify(entries[b.dataset.copy].data || {})); draw(); });
      $$('[data-fid]', sh).forEach(inp => inp.oninput = () => { data.f[inp.dataset.fid] = inp.value; });
      $$('[data-ov]', sh).forEach(inp => inp.oninput = () => { const [oid, i, k] = inp.dataset.ov.split('|'); data.o[oid][Number(i)][k] = inp.value; });
      $$('[data-oadd]', sh).forEach(b => b.onclick = () => { const oid = b.dataset.oadd; (data.o[oid] = data.o[oid] || []).push({}); draw(); });
      $$('[data-odel]', sh).forEach(b => b.onclick = () => { const [oid, i] = b.dataset.odel.split('|'); data.o[oid].splice(Number(i), 1); draw(); });
      const save = async (status) => {
        try { await S.be.call('extractSave', { id, data, status, consensus: mode === 'consensus' }); await M().extractions(true); ARSITU.log('extract', mode, 'meta'); UI.toast(L('Tersimpan', 'Saved'), 'ok'); if (status === 'done') { sh.close(); if (after) after(); } }
        catch (e) { UI.toast(ARSITU.errText(e), 'bad'); }
      };
      const dr = $('#edDraft', sh), dn = $('#edDone', sh); if (dr) dr.onclick = () => save('draft'); if (dn) dn.onclick = () => save('done');
    }
    draw();
  }
  function fieldHtml(f, v, ro, others) {
    const diff = others && others.length > 1 && others.some(x => String(x || '') !== String(others[0] || '')) ? `<div class="help diff">${esc(L('Berbeda: ', 'Differs: ')) + others.map(x => esc(x || '-')).join(' | ')}</div>` : '';
    const dis = ro ? 'disabled' : '';
    let inp;
    if (f.type === 'textarea') inp = `<textarea class="inp" rows="2" data-fid="${esc(f.id)}" ${dis}>${esc(v || '')}</textarea>`;
    else if (f.type === 'select') inp = `<select class="inp" data-fid="${esc(f.id)}" ${dis}><option value=""></option>${(f.options || []).map(o => `<option ${String(v) === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    else inp = `<input class="inp" ${f.type === 'number' ? 'inputmode="decimal"' : ''} data-fid="${esc(f.id)}" value="${esc(v === undefined ? '' : v)}" ${dis}>`;
    return `<div class="field ${f.type === 'textarea' ? 'span2' : ''}"><label>${esc(f.label)}</label>${inp}${diff}</div>`;
  }
  function outcomeHtml(o, rows, ro) {
    const k = KIND(o.kind), arms = !!k.arms, cols = arms ? [['treatment', 'Perlakuan', 'Treatment']].concat(k.arms) : [['label', 'Perbandingan (opsional)', 'Comparison (optional)']].concat(k.fields, [['group', 'Subgrup (opsional)', 'Subgroup (optional)']]);
    return `<div class="obox mt"><div class="row"><b class="grow">${esc(o.name)}</b><span class="small muted">${esc(L(k.label[0], k.label[1]))}</span></div>
      <div class="tbl-wrap"><table class="tbl ex"><thead><tr>${cols.map(c => `<th>${esc(L(c[1], c[2]))}</th>`).join('')}${ro ? '' : '<th></th>'}</tr></thead><tbody>
      ${rows.map((x, i) => `<tr>${cols.map(c => `<td><input class="inp sm" ${['treatment', 'label', 'group'].indexOf(c[0]) >= 0 ? '' : 'inputmode="decimal"'} data-ov="${esc(o.id)}|${i}|${c[0]}" value="${esc(x[c[0]] === undefined ? '' : x[c[0]])}" ${ro ? 'disabled' : ''}></td>`).join('')}${ro ? '' : `<td><button class="ibtn sm" data-odel="${esc(o.id)}|${i}">${I('trash')}</button></td>`}</tr>`).join('')}</tbody></table></div>
      ${ro ? '' : `<button class="btn sm line mt" data-oadd="${esc(o.id)}">${I('plus')} ${esc(arms ? L('Tambah lengan', 'Add arm') : L('Tambah baris data', 'Add data row'))}</button>`}</div>`;
  }
  function converters() {
    const C = MetaEngine.convert, n2 = (x) => fmt.n(x, 3);
    const sh = UI.sheet(`<div class="conv"><h4>${esc(L('Median dan IQR ke rerata dan SD (Wan 2014)', 'Median and IQR to mean and SD (Wan 2014)'))}</h4><div class="row wrap"><input class="inp sm" placeholder="Q1" id="c1"><input class="inp sm" placeholder="Median" id="c2"><input class="inp sm" placeholder="Q3" id="c3"><input class="inp sm" placeholder="n" id="c4"><button class="btn sm" id="cA">=</button><b id="cAo"></b></div>
      <h4 class="mt">${esc(L('Median dan rentang ke rerata dan SD', 'Median and range to mean and SD'))}</h4><div class="row wrap"><input class="inp sm" placeholder="Min" id="d1"><input class="inp sm" placeholder="Median" id="d2"><input class="inp sm" placeholder="Max" id="d3"><input class="inp sm" placeholder="n" id="d4"><button class="btn sm" id="cB">=</button><b id="cBo"></b></div>
      <h4 class="mt">${esc(L('SE atau IK 95% ke SD', 'SE or 95% CI to SD'))}</h4><div class="row wrap"><input class="inp sm" placeholder="SE" id="e1"><input class="inp sm" placeholder="n" id="e2"><button class="btn sm" id="cC">=</button><b id="cCo"></b></div>
      <div class="row wrap mt"><input class="inp sm" placeholder="${esc(L('IK bawah', 'Lower CI'))}" id="f1"><input class="inp sm" placeholder="${esc(L('IK atas', 'Upper CI'))}" id="f2"><input class="inp sm" placeholder="n" id="f3"><button class="btn sm" id="cD">=</button><b id="cDo"></b></div>
      <h4 class="mt">${esc(L('Gabungkan dua kelompok (Cochrane Handbook 6.5.2.10)', 'Combine two groups (Cochrane Handbook 6.5.2.10)'))}</h4><div class="row wrap"><input class="inp sm" placeholder="n1" id="g1"><input class="inp sm" placeholder="mean1" id="g2"><input class="inp sm" placeholder="SD1" id="g3"><input class="inp sm" placeholder="n2" id="g4"><input class="inp sm" placeholder="mean2" id="g5"><input class="inp sm" placeholder="SD2" id="g6"><button class="btn sm" id="cE">=</button><b id="cEo"></b></div>
      <h4 class="mt">${esc(L('SE dari IK atau nilai p (rasio pada skala log)', 'SE from a CI or p value (ratios on the log scale)'))}</h4><div class="row wrap"><input class="inp sm" placeholder="${esc(L('Estimasi', 'Estimate'))}" id="h1"><input class="inp sm" placeholder="${esc(L('IK bawah', 'Lower CI'))}" id="h2"><input class="inp sm" placeholder="${esc(L('IK atas', 'Upper CI'))}" id="h3"><input class="inp sm" placeholder="p" id="h4"><label class="small"><input type="checkbox" id="h5"> ${esc(L('rasio', 'ratio'))}</label><button class="btn sm" id="cF">=</button><b id="cFo"></b></div></div>`, { title: L('Konversi data', 'Data converters'), wide: true });
    const v = (i) => MetaEngine.util.num($('#' + i, sh).value);
    $('#cA', sh).onclick = () => { const r = C.fromMedianIQR(v('c1'), v('c2'), v('c3'), v('c4')); $('#cAo', sh).textContent = 'mean ' + n2(r.mean) + ', SD ' + n2(r.sd); };
    $('#cB', sh).onclick = () => { const r = C.fromMedianRange(v('d1'), v('d2'), v('d3'), v('d4')); $('#cBo', sh).textContent = 'mean ' + n2(r.mean) + ', SD ' + n2(r.sd); };
    $('#cC', sh).onclick = () => { $('#cCo', sh).textContent = 'SD ' + n2(C.sdFromSE(v('e1'), v('e2'))); };
    $('#cD', sh).onclick = () => { $('#cDo', sh).textContent = 'SD ' + n2(C.sdFromCI(v('f1'), v('f2'), v('f3'))); };
    $('#cE', sh).onclick = () => { const r = C.combineGroups(v('g1'), v('g2'), v('g3'), v('g4'), v('g5'), v('g6')); $('#cEo', sh).textContent = 'n ' + r.n + ', mean ' + n2(r.mean) + ', SD ' + n2(r.sd); };
    $('#cF', sh).onclick = () => { const ratio = $('#h5', sh).checked, se = isFinite(v('h2')) && isFinite(v('h3')) ? C.seFromCI(v('h2'), v('h3'), ratio) : C.seFromP(v('h1'), v('h4'), ratio); $('#cFo', sh).textContent = 'SE ' + n2(se) + (ratio ? ' (log)' : ''); };
  }

  // ---------------------------------------------------------------- risk of bias
  async function rob(body) {
    const S = M().S, items = await M().robs(true), inc = M().refList('included'), lab = M().labels(), def = M().cfg('rob').tool, meE = M().me();
    const toolOf = (id) => { const e = items.filter(x => x.id === id).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0]; return e ? e.tool : def; };
    const tools = {}; inc.forEach(r => { const t = toolOf(r.id); (tools[t] = tools[t] || []).push(r); });
    body.innerHTML = `<div class="card"><b>${esc(L('Penilaian risiko bias', 'Risk-of-bias assessment'))}</b><div class="small muted">${esc(L('Klik studi untuk menilai. Alat bawaan: ', 'Click a study to assess it. Default tool: ')) + esc(T.ROB[def].name)} · ${esc(L('rujukan: ', 'reference: ')) + esc(T.ROB[def].ref)}</div></div>
      <div class="list mt">${inc.map(r => { const t = toolOf(r.id), fin = final(items, r.id, t), mine = items.find(x => x.id === r.id && x.who === meE && x.tool === t), ov = fin ? (fin.data.overall || T.ROB[t].overall(fin.data.j || {})) : '';
        const c = T.JUDGE[ov]; return `<div class="li" data-id="${esc(r.id)}"><div class="grow"><div class="li-t">${esc(lab[r.id] || MetaRefs.label(r))}</div><div class="li-s">${esc(T.ROB[t].name)}${mine ? ' · ' + esc(L('sudah saya nilai', 'assessed by me')) : ''}${fin && fin.who === '_konsensus' ? ' · ' + esc(L('konsensus', 'consensus')) : ''}</div></div>${c ? `<span class="chip" style="background:${c[0]};color:#fff">${esc(L(c[1], c[2]))}</span>` : `<span class="chip gray">${esc(L('belum', 'not yet'))}</span>`}${I('chev', 'chev')}</div>`; }).join('') || `<div class="li">${UI.empty(L('Belum ada studi yang disertakan.', 'No included studies yet.'), 'shield')}</div>`}</div>
      ${Object.keys(tools).map(t => `<div class="card mt"><h3>${esc(T.ROB[t].name)}</h3><div id="robFig_${t}"></div></div>`).join('')}`;
    $$('.li[data-id]', body).forEach(li => li.onclick = () => assess(li.dataset.id, toolOf(li.dataset.id), () => rob(body)));
    Object.keys(tools).forEach(t => {
      const studies = tools[t].map(r => { const f = final(items, r.id, t); return f ? { label: lab[r.id] || MetaRefs.label(r), j: f.data.j || {}, overall: f.data.overall || T.ROB[t].overall(f.data.j || {}) } : null; }).filter(Boolean);
      const el = $('#robFig_' + t, body); if (!studies.length) { el.innerHTML = `<div class="small muted">${esc(L('Belum ada penilaian.', 'No assessments yet.'))}</div>`; return; }
      const doms = T.ROB[t].domains.map((d, i) => ({ id: d.id, short: 'D' + (i + 1), full: L(d.id_, d.en) }));
      const order = T.ROB[t].kind === 'stars' ? ['good', 'fair', 'poor', '2', '1', '0'] : (T.ROB[t].scale || []).map(x => x[0]);
      el.innerHTML = MetaReport.figHtml(MetaPlots.robTraffic(studies, doms, T.JUDGE, ARSITU.lang()), 'rob_traffic_' + t) + MetaReport.figHtml(MetaPlots.robSummary(studies, doms, T.JUDGE, ARSITU.lang(), order.concat(['low', 'some', 'high', 'moderate', 'serious', 'critical', 'unclear', 'ni']).filter((v, i, a) => a.indexOf(v) === i)), 'rob_summary_' + t);
      MetaReport.bindFigs(el);
    });
  }
  // consensus, else the latest entry (lead/viewer see all; a reviewer sees own + consensus)
  function final(items, id, tool) { const e = items.filter(x => x.id === id && x.tool === tool); return e.find(x => x.who === '_konsensus') || e.sort((a, b) => String(b.at).localeCompare(String(a.at)))[0] || null; }
  function assess(id, tool, after) {
    const S = M().S, r = S.refs.get(id), lead = M().can('lead'), canEdit = M().can('vote'), meE = M().me(), nRev = Number(M().cfg('rob').reviewers || 1);
    let t = tool, mode = 'mine';
    const sh = UI.sheet(`<div id="rbBody"></div>`, { title: M().labels()[id] || MetaRefs.label(r), wide: true });
    function load() { const items = S.robs, src = mode === 'consensus' ? items.find(x => x.id === id && x.tool === t && x.who === '_konsensus') : items.find(x => x.id === id && x.tool === t && x.who === meE); return JSON.parse(JSON.stringify((src && src.data) || { j: {}, s: {} })); }
    let data = load();
    function draw() {
      const tl = T.ROB[t], others = S.robs.filter(x => x.id === id && x.tool === t && x.who !== '_konsensus' && x.who !== meE);
      const auto = tl.overall(data.j || {});
      $('#rbBody', sh).innerHTML = `<div class="small muted">${esc(r.judul)}</div>
        <div class="grid2 mt"><div class="field"><label>${esc(L('Alat', 'Tool'))}</label><select class="inp" id="rbT" ${canEdit ? '' : 'disabled'}>${Object.keys(T.ROB).map(k => `<option value="${k}" ${k === t ? 'selected' : ''}>${esc(T.ROB[k].name)}</option>`).join('')}</select><div class="help">${esc(tl.ref)}</div></div>
        ${lead && nRev > 1 ? `<div class="field"><label>${esc(L('Mode', 'Mode'))}</label><div class="seg" id="rbM"><button type="button" data-m="mine" class="${mode === 'mine' ? 'on' : ''}">${esc(L('Penilaian saya', 'My assessment'))}</button><button type="button" data-m="consensus" class="${mode === 'consensus' ? 'on' : ''}">${esc(L('Konsensus', 'Consensus'))}</button></div></div>` : ''}</div>
        ${tl.domains.map((d, i) => { const oth = others.map(o => (o.data.j || {})[d.id]).filter(Boolean); return `<div class="rob-dom"><div class="row wrap" style="gap:8px"><b class="grow">${tl.kind === 'domains' ? 'D' + (i + 1) + '. ' : ''}${esc(L(d.id_, d.en))}</b>
          <select class="inp sm" data-j="${esc(d.id)}" style="width:auto" ${canEdit ? '' : 'disabled'}><option value=""></option>${d.scale.map(sv => `<option value="${sv[0]}" ${(data.j || {})[d.id] === sv[0] ? 'selected' : ''}>${esc(L(sv[1], sv[2]))}</option>`).join('')}</select></div>
          ${d.hint ? `<div class="help">${esc(L(d.hint[0], d.hint[1]))}</div>` : ''}${oth.length && (lead || mode === 'consensus') ? `<div class="help">${esc(L('Penilai lain: ', 'Other assessors: ')) + oth.map(x => esc(L((T.JUDGE[x] || [])[1] || x, (T.JUDGE[x] || [])[2] || x))).join(', ')}</div>` : ''}
          <textarea class="inp sm mt" rows="1" data-s="${esc(d.id)}" placeholder="${esc(L('Dukungan untuk penilaian (kutipan atau alasan)', 'Support for judgement (quote or rationale)'))}" ${canEdit ? '' : 'disabled'}>${esc((data.s || {})[d.id] || '')}</textarea></div>`; }).join('')}
        <div class="field mt"><label>${esc(L('Penilaian keseluruhan', 'Overall judgement'))}</label><select class="inp" id="rbO" ${canEdit ? '' : 'disabled'}><option value="">${esc(L('Otomatis: ', 'Automatic: ')) + esc(auto ? L(T.JUDGE[auto][1], T.JUDGE[auto][2]) : '-')}</option>${['low', 'some', 'moderate', 'serious', 'critical', 'high', 'unclear', 'good', 'fair', 'poor'].map(v => `<option value="${v}" ${data.overall === v ? 'selected' : ''}>${esc(L(T.JUDGE[v][1], T.JUDGE[v][2]))}</option>`).join('')}</select></div>
        ${canEdit ? `<button class="btn block" id="rbSave">${I('check')} ${esc(mode === 'consensus' ? L('Simpan konsensus', 'Save consensus') : L('Simpan penilaian', 'Save assessment'))}</button>` : ''}`;
      const ts = $('#rbT', sh); ts.onchange = () => { t = ts.value; data = load(); draw(); };
      $$('[data-m]', sh).forEach(b => b.onclick = () => { mode = b.dataset.m; data = load(); draw(); });
      $$('[data-j]', sh).forEach(s => s.onchange = () => { data.j = data.j || {}; data.j[s.dataset.j] = s.value; draw(); });
      $$('[data-s]', sh).forEach(s => s.oninput = () => { data.s = data.s || {}; data.s[s.dataset.s] = s.value; });
      $('#rbO', sh).onchange = (e) => { data.overall = e.target.value; };
      const sv = $('#rbSave', sh); if (sv) sv.onclick = async () => { try { await S.be.call('robSave', { id, tool: t, data, consensus: mode === 'consensus' }); await M().robs(true); ARSITU.log('rob', t, 'meta'); UI.toast(L('Tersimpan', 'Saved'), 'ok'); sh.close(); if (after) after(); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); } };
    }
    draw();
  }
  return { settingsForm, extraction, rob, final, KIND };
})();
