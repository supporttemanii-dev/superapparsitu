/* ARsitu Collect: form builder (like KoBoToolbox / Clappia): questions, skip logic, calculations, validation, preview.
   Adapted from Survey Master (Anom Harjana). */
const Builder = (() => {
  const T = Engine.TYPES;
  const OPS = Object.keys(Engine.OPS).map(k => [k, Engine.OPS[k]]);
  const OP_PILIHAN = ['=', '!=', 'salah_satu', 'bukan_salah_satu', 'terisi', 'kosong'];
  const OP_MULTI = ['memuat', 'tidak_memuat', 'salah_satu', 'bukan_salah_satu', 'jumlah_pilih', 'terisi', 'kosong'];
  const OP_ANGKA = ['=', '!=', '>', '<', '>=', '<=', 'antara', 'terisi', 'kosong'];
  const OP_TEKS = ['=', '!=', 'salah_satu', 'terisi', 'kosong'];
  const HARI = () => (ARSITU.lang() === 'en' ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] : ['Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu', 'Minggu']).map((l, i) => ({ v: String(i + 1), l }));
  const TL = t => (ARSITU.lang() === 'en' && T[t] && T[t].en) || (T[t] && T[t].label) || t;
  const OPL = o => { const en = { '=': 'equals', '!=': 'does not equal', '>': 'greater than', '<': 'less than', '>=': 'at least', '<=': 'at most', antara: 'between', salah_satu: 'is one of', bukan_salah_satu: 'is none of', memuat: 'includes', tidak_memuat: 'does not include', jumlah_pilih: 'number chosen ≥', terisi: 'is answered', kosong: 'is empty' }; return ARSITU.lang() === 'en' ? en[o] : Engine.OPS[o]; };
  const FUNGSI_BANTU = () => [['jika(syarat, a, b)', L('nilai a bila syarat benar, selain itu b', 'a if the condition is true, otherwise b')], ['bulat(x, d)', L('pembulatan', 'rounding')], ['min(a,b,...) / max(...)', L('nilai terkecil/terbesar', 'smallest/largest value')], ['jumlah(a,b,...) / rata(...)', L('jumlah / rata-rata (kosong diabaikan)', 'sum / mean (blanks ignored)')], ['abs(x) / akar(x)', L('nilai mutlak / akar kuadrat', 'absolute value / square root')], ['hari_antara(t1, t2)', L('selisih hari dua tanggal', 'days between two dates')], ['minggu_antara(t1, t2)', L('selisih minggu (dibulatkan ke bawah)', 'weeks between (rounded down)')], ['tahun_antara(t1, t2)', L('selisih tahun (umur)', 'years between (age)')], ['tambah_hari(t, n)', L('tanggal + n hari', 'date + n days')], ['hari_ini()', L('tanggal hari ini', "today's date")]];

  function newQ(tipe, form) {
    let n = (form.pertanyaan || []).length + 1;
    let id = 'q' + n;
    while (form.pertanyaan.some(q => q.id === id)) id = 'q' + (++n);
    const q = { id, tipe, label: tipe === 'halaman' ? L('Bagian baru', 'New section') : tipe === 'catatan' ? L('Teks keterangan', 'Note text') : L('Pertanyaan baru', 'New question'), wajib: !Engine.NON_INPUT[tipe] && tipe !== 'hitung' };
    if (T[tipe].opsi) q.opsi = Engine.opsiList([L('Opsi 1', 'Option 1'), L('Opsi 2', 'Option 2')]);
    if (tipe === 'matriks') { q.baris = Engine.opsiList([L('Baris 1', 'Row 1'), L('Baris 2', 'Row 2')]); q.opsi = Engine.opsiList([L('Kurang', 'Poor'), L('Cukup', 'Fair'), L('Baik', 'Good')]); }
    if (tipe === 'rating') q.max = 5;
    if (tipe === 'skala_linear') { q.min = 0; q.max = 10; q.lbl_min = L('Sangat tidak mungkin', 'Very unlikely'); q.lbl_max = L('Sangat mungkin', 'Very likely'); }
    if (tipe === 'hitung') { q.label = L('Hasil perhitungan', 'Calculated result'); q.rumus = ''; q.desimal = 2; q.tampil_nilai = true; q.wajib = false; }
    return q;
  }

  function mount(el, form, opts) {
    form = JSON.parse(JSON.stringify(form));
    form.pertanyaan = form.pertanyaan || [];
    let tab = 'q', open = -1, dirty = false, lastCheck = Engine.periksaLogika(form);

    const lgOpen = {};
    function render() {
      lastCheck = Engine.periksaLogika(form);
      el.innerHTML = UI.topbar(form.id ? L('Ubah formulir', 'Edit form') : L('Formulir baru', 'New form'), { right: `<button class="btn sm" style="background:#fff;color:var(--pri)" id="b-save">${I('check')} ${esc(L('Simpan', 'Save'))}</button>` }) +
        `<div class="wrap narrow mt"><div class="seg" id="b-tabs">
          <button data-t="q" class="${tab === 'q' ? 'on' : ''}">${esc(L('Pertanyaan', 'Questions'))} (${form.pertanyaan.filter(q => !Engine.NON_INPUT[q.tipe]).length})</button>
          <button data-t="s" class="${tab === 's' ? 'on' : ''}">${esc(L('Pengaturan', 'Settings'))}</button>
          <button data-t="p" class="${tab === 'p' ? 'on' : ''}">${esc(L('Pratinjau', 'Preview'))}</button></div>
          <div id="b-body" class="mt"></div></div>`;
      $$('#b-tabs button', el).forEach(b => b.onclick = () => { tab = b.dataset.t; render(); });
      $('#b-save', el).onclick = save;
      const bk = $('[data-back]', el); if (bk) bk.onclick = async () => { if (!dirty || await UI.confirm(L('Perubahan belum disimpan. Tinggalkan editor?', 'Changes are not saved. Leave the editor?'), L('Tinggalkan', 'Leave'), true)) opts.onClose(); };
      const body = $('#b-body', el);
      if (tab === 'q') renderQuestions(body);
      else if (tab === 's') renderSettings(body);
      else renderPreview(body);
    }

    async function save() {
      if (!form.judul) { UI.toast(L('Judul formulir wajib diisi', 'The form needs a title'), 'bad'); tab = 's'; render(); return; }
      const ids = form.pertanyaan.map(q => q.id);
      const dup = ids.find((x, i) => ids.indexOf(x) !== i);
      if (dup) { UI.toast(L('ID pertanyaan ganda: ', 'Duplicate question ID: ') + dup, 'bad'); return; }
      const badId = ids.find(x => !/^[a-z][a-z0-9_]{0,59}$/.test(x));
      if (badId) { UI.toast(L('ID harus diawali huruf kecil, lalu huruf/angka/garis bawah: ', 'IDs start with a lowercase letter, then letters/digits/underscores: ') + badId, 'bad'); return; }
      const gal = Engine.periksaLogika(form).filter(x => x.jenis === 'galat');
      if (gal.length && form.status === 'aktif' && !(await UI.confirm(gal.length + L(' galat logika ditemukan (lihat Pemeriksa logika). Tetap simpan formulir aktif ini?', ' logic errors found (see the Logic checker). Save this active form anyway?'), L('Tetap simpan', 'Save anyway')))) return;
      const btn = $('#b-save', el); btn.disabled = true;
      try {
        const saved = await opts.onSave(JSON.parse(JSON.stringify(form)));
        if (saved && saved.id) { form.id = saved.id; form.versi = saved.versi; }
        dirty = false;
        UI.toast(L('Formulir tersimpan', 'Form saved'), 'ok');
      } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); }
      btn.disabled = false;
    }

    /* ---------- Tab Pertanyaan ---------- */
    function renderQuestions(body) {
      body.innerHTML = `
        <div class="row wrap" style="margin-bottom:12px">
          <button class="btn sm ghost" id="b-tpl">${I('star')} ${esc(L('Templat', 'Templates'))}</button>
          <button class="btn sm line" id="b-exp">${I('dl')} ${esc(L('Ekspor JSON', 'Export JSON'))}</button>
          <label class="btn sm line">${I('up')} ${esc(L('Impor JSON', 'Import JSON'))}<input type="file" accept=".json" id="b-imp" hidden></label>
        </div>
        ${checkerHtml()}
        <div id="b-list">${form.pertanyaan.length ? form.pertanyaan.map((q, i) => qCard(q, i)).join('') : UI.empty(L('Belum ada pertanyaan. Tekan tombol di bawah untuk menambah, atau pakai templat.', 'No questions yet. Press the button below to add one, or use a template.'), 'build')}</div>
        <button class="btn lg block mt" id="b-add">${I('plus')} ${esc(L('Tambah pertanyaan', 'Add question'))}</button>`;
      $('#b-add', body).onclick = () => palette(form.pertanyaan.length);
      $('#b-tpl', body).onclick = () => {
        const s = UI.sheet(`<div class="list">${Templates.list().map(t => `<button class="li" data-tp="${t.id}" style="width:100%;text-align:left"><div class="grow"><b>${esc(t.name)}</b><div class="small muted">${esc(t.desc)}</div></div>${I('chev', 'chev')}</button>`).join('')}</div>`, { title: L('Sisipkan templat', 'Insert a template') });
        $$('[data-tp]', s).forEach(b => b.onclick = () => {
          const t = Templates.get(b.dataset.tp), exist = new Set(form.pertanyaan.map(q => q.id));
          t.pertanyaan.forEach(q => { let id = q.id; while (exist.has(id)) id += '_2'; q.id = id; exist.add(id); form.pertanyaan.push(q); });
          if (!form.judul) form.judul = t.judul;
          dirty = true; s.remove(); UI.toast(L('Templat ditambahkan', 'Template added'), 'ok'); render();
        });
      };
      $('#b-exp', body).onclick = () => UI.download((form.judul || 'form').replace(/\W+/g, '_') + '.json', new Blob([JSON.stringify(form, null, 2)], { type: 'application/json' }));
      $('#b-imp', body).onchange = async e => {
        try {
          const j = JSON.parse(await e.target.files[0].text());
          if (!Array.isArray(j.pertanyaan)) throw new Error(L('Format tidak dikenali', 'Unknown format'));
          const id = form.id; Object.assign(form, j); form.id = id; dirty = true; UI.toast(L('Formulir diimpor', 'Form imported'), 'ok'); render();
        } catch (er) { UI.toast(L('Gagal impor: ', 'Import failed: ') + er.message, 'bad'); }
      };
      $$('.qcard', body).forEach(c => bindCard(c, parseInt(c.dataset.i, 10)));
      $$('[data-goq]', body).forEach(x => x.onclick = () => { open = form.pertanyaan.findIndex(q => q.id === x.dataset.goq); lgOpen[x.dataset.goq] = 1; render(); setTimeout(() => { const cd = $(`.qcard[data-i="${open}"]`, el); if (cd) cd.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50); });
    }
    function checkerHtml() {
      const g = lastCheck.filter(x => x.jenis === 'galat'), w = lastCheck.filter(x => x.jenis !== 'galat');
      const nLogic = form.pertanyaan.filter(q => Engine.normLogika(q.logika) || Engine.normLogika(q.akhiri) || q.tipe === 'hitung' || q.lanjut || (q.opsi || []).some(o => o.lompat || o.tampil)).length;
      if (!lastCheck.length) return nLogic ? `<div class="lg-check ok">${I('check')} ${esc(L('Pemeriksa logika: tidak ada masalah pada ' + nLogic + ' pertanyaan berlogika.', 'Logic checker: no problems in ' + nLogic + ' questions with logic.'))}</div>` : '';
      return `<details class="lg-check ${g.length ? 'bad' : 'warn'}" open><summary>${I('help')} ${esc(L('Pemeriksa logika: ' + g.length + ' galat, ' + w.length + ' peringatan', 'Logic checker: ' + g.length + ' errors, ' + w.length + ' warnings'))}</summary>
        <div class="list mt">${lastCheck.map(x => `<div class="li" data-goq="${esc(x.q)}"><span class="chip ${x.jenis === 'galat' ? 'bad' : 'warn'}">${esc(x.jenis === 'galat' ? L('galat', 'error') : L('peringatan', 'warning'))}</span><div class="grow small"><code>${esc(x.q)}</code> · ${esc(x.pesan)}</div>${I('chev', 'chev')}</div>`).join('')}</div></details>`;
    }

    function badges(q) {
      const b = [];
      if (Engine.normLogika(q.logika)) b.push(['eye', q.tipe === 'halaman' ? L('bagian bersyarat', 'conditional section') : L('tampil bersyarat', 'show if')]);
      if ((q.opsi || []).some(o => o.lompat) || q.lompat_ya || q.lompat_tidak || q.lanjut) b.push(['branch', L('lompat', 'jump')]);
      if ((q.opsi || []).some(o => o.tampil)) b.push(['filter', L('filter opsi', 'option filter')]);
      if (Engine.normLogika(q.akhiri)) b.push(['x', L('akhiri survei', 'end survey')]);
      if (Engine.normLogika(q.validasi)) b.push(['shield', L('validasi', 'validation')]);
      if (q.tipe === 'hitung') b.push(['fx', q.rumus || L('rumus kosong', 'no formula')]);
      if (/\{[A-Za-z0-9_]+\}/.test((q.label || '') + (q.hint || ''))) b.push(['link', 'piping']);
      const er = (lastCheck || []).filter(x => x.q === q.id);
      if (er.length) b.push(['help', er.length + L(' masalah', ' issues'), er.some(x => x.jenis === 'galat') ? 'bad' : 'warn']);
      return b.length ? `<div class="lg-badges">${b.map(x => `<span class="chip ${x[2] || 'info'}">${I(x[0])}${esc(x[1])}</span>`).join('')}</div>` : '';
    }

    function qCard(q, i) {
      const isOpen = open === i;
      const t = T[q.tipe] || { ico: '?', label: q.tipe };
      return `<div class="qcard ${isOpen ? 'open' : ''} ${q.tipe === 'halaman' ? 'page' : ''}" data-i="${i}">
        <div class="qc-head" data-toggle><div class="qc-type">${t.ico}</div><div class="grow"><div class="qc-lbl">${esc(q.label)}</div>
          <div class="small muted">${esc(TL(q.tipe))} · <code>${esc(q.id)}</code>${q.wajib ? ' · ' + esc(L('wajib', 'required')) : ''}${q.pii ? ' · ' + esc(L('data pribadi', 'personal data')) : ''}</div>${badges(q)}</div>
          ${I(isOpen ? 'up' : 'down', 'chev')}</div>
        ${isOpen ? `<div class="qc-body">${editor(q, i)}</div>` : ''}
      </div>`;
    }

    function editor(q, i) {
      const t = T[q.tipe];
      let h = `<div class="field"><label>${esc(q.tipe === 'halaman' ? L('Judul bagian', 'Section title') : L('Teks pertanyaan', 'Question text'))}</label><textarea class="inp" rows="2" data-f="label">${esc(q.label)}</textarea></div>`;
      if (q.tipe === 'halaman') return h + sectionEditor(q, i) + tools(i);
      h += `<div class="help" style="margin:-6px 0 10px">${esc(L('Sisipkan jawaban sebelumnya dengan', 'Insert an earlier answer with'))} <code>{id}</code>, ${esc(L('mis.', 'e.g.'))} <code>{nama}</code>, ${esc(L('atau konteks', 'or context'))} <code>{_enumerator}</code>, <code>{_tanggal}</code>.</div>`;
      h += `<div class="field"><label>${esc(L('Petunjuk (opsional)', 'Hint (optional)'))}</label><input class="inp" data-f="hint" value="${esc(q.hint || '')}"></div>`;
      if (q.tipe === 'catatan') return h + condBlock(q, 'logika', i, L('Tampilkan teks ini jika', 'Show this text if'), L('Selalu tampil', 'Always shown')) + tools(i);
      if (q.tipe === 'hitung') return h + `<div class="field"><label>${esc(L('ID variabel', 'Variable ID'))}</label><input class="inp" data-f="id" value="${esc(q.id)}"></div>` + hitungEditor(q, i) + condBlock(q, 'logika', i, L('Hitung & tampilkan jika', 'Calculate & show if'), L('Selalu dihitung', 'Always calculated')) + tools(i);
      h += `<div class="field"><label>${esc(L('ID variabel', 'Variable ID'))}</label><input class="inp" data-f="id" value="${esc(q.id)}"><div class="help">${esc(L('Nama kolom di spreadsheet dan di ARsitu Stats. Huruf kecil, angka, garis bawah.', 'Column name in the spreadsheet and in ARsitu Stats. Lowercase letters, digits, underscores.'))}</div></div>
        <div class="field"><label>${esc(L('Jenis pertanyaan', 'Question type'))}</label><select class="inp" data-f="tipe">${Object.keys(T).filter(k => k !== 'halaman' && k !== 'catatan').map(k => `<option value="${k}" ${k === q.tipe ? 'selected' : ''}>${esc(TL(k))}</option>`).join('')}</select></div>
        <label class="switch"><span>${esc(L('Wajib diisi', 'Required'))}</span><input type="checkbox" data-b="wajib" ${q.wajib ? 'checked' : ''}></label>
        <label class="switch"><span>${esc(L('Data pribadi (disembunyikan dari dasbor)', 'Personal data (hidden from dashboards)'))}</span><input type="checkbox" data-b="pii" ${q.pii ? 'checked' : ''}></label>`;
      if (q.tipe === 'angka' || q.tipe === 'desimal') h += `<div class="row"><div class="field grow"><label>${esc(L('Minimal', 'Minimum'))}</label><input class="inp" type="number" data-n="min" value="${esc(q.min ?? '')}"></div><div class="field grow"><label>${esc(L('Maksimal', 'Maximum'))}</label><input class="inp" type="number" data-n="max" value="${esc(q.max ?? '')}"></div></div>`;
      if (q.tipe === 'tanggal') h += `<div class="row"><div class="field grow"><label>${esc(L('Tanggal paling awal', 'Earliest date'))}</label><input class="inp" type="date" data-f="min" value="${esc(q.min || '')}"></div><div class="field grow"><label>${esc(L('Paling akhir', 'Latest date'))}</label><input class="inp" type="date" data-f="max" value="${esc(q.max || '')}"></div></div>`;
      if (q.tipe === 'kotakcentang') h += `<div class="row"><div class="field grow"><label>${esc(L('Minimal dipilih', 'Choose at least'))}</label><input class="inp" type="number" min="0" data-n="min_pilih" value="${esc(q.min_pilih ?? '')}"></div><div class="field grow"><label>${esc(L('Maksimal dipilih', 'Choose at most'))}</label><input class="inp" type="number" min="0" data-n="max_pilih" value="${esc(q.max_pilih ?? '')}"></div></div>`;
      if (q.tipe === 'teks' || q.tipe === 'paragraf') h += `<div class="field"><label>${esc(L('Maks. karakter (opsional)', 'Max. characters (optional)'))}</label><input class="inp" type="number" data-n="max" value="${esc(q.max ?? '')}"></div>`;
      if (q.tipe === 'rating') h += `<div class="field"><label>${esc(L('Jumlah bintang', 'Number of stars'))}</label><input class="inp" type="number" min="3" max="10" data-n="max" value="${esc(q.max || 5)}"></div>`;
      if (q.tipe === 'skala_linear') h += `<div class="row"><div class="field grow"><label>${esc(L('Dari', 'From'))}</label><input class="inp" type="number" data-n="min" value="${esc(q.min ?? 1)}"></div><div class="field grow"><label>${esc(L('Sampai', 'To'))}</label><input class="inp" type="number" data-n="max" value="${esc(q.max ?? 10)}"></div></div>
        <div class="row"><div class="field grow"><label>${esc(L('Label kiri', 'Left label'))}</label><input class="inp" data-f="lbl_min" value="${esc(q.lbl_min || '')}"></div><div class="field grow"><label>${esc(L('Label kanan', 'Right label'))}</label><input class="inp" data-f="lbl_max" value="${esc(q.lbl_max || '')}"></div></div>`;
      if (q.tipe === 'matriks') h += optEditor(q, 'baris', L('Baris (pernyataan)', 'Rows (statements)'));
      if (t.opsi) h += optEditor(q, 'opsi', q.tipe === 'matriks' ? L('Kolom (pilihan)', 'Columns (choices)') : L('Pilihan jawaban', 'Answer choices'));
      if (q.tipe === 'pilihan') h += `<label class="switch"><span>${esc(L('Tambah opsi "Lainnya" + isian', 'Add an "Other" option with a text box'))}</span><input type="checkbox" data-b="lainnya" ${q.lainnya ? 'checked' : ''}></label>`;
      h += logicPanel(q, i);
      return h + tools(i);
    }

    function optEditor(q, key, title) {
      const list = q[key] || [];
      return `<div class="field"><label>${esc(title)}</label>
        ${list.map((o, j) => `<div class="opt-row"><input class="inp val" data-ov="${key}:${j}" value="${esc(o.v)}" title="${esc(L('Nilai', 'Value'))}"><input class="inp grow" data-ol="${key}:${j}" value="${esc(o.l)}" placeholder="Label"><button class="ibtn" data-odel="${key}:${j}" title="${esc(L('Hapus', 'Remove'))}">${I('x')}</button></div>`).join('')}
        <div class="row"><button class="btn sm ghost" data-oadd="${key}">${I('plus')} ${esc(L('Opsi', 'Option'))}</button><button class="btn sm line" data-obulk="${key}">${esc(L('Tempel banyak', 'Paste many'))}</button></div>
        <div class="help">${esc(L('Kolom kiri = nilai yang disimpan (kode), kanan = teks yang tampil.', 'Left = stored value (code), right = displayed text.'))}</div></div>`;
    }

    /* ====== Editor logika lengkap ====== */
    const ya = [{ v: '1', l: L('Ya', 'Yes') }, { v: '0', l: L('Tidak', 'No') }];
    function KTX(k) { const en = { _enumerator: 'Respondent / enumerator email', _mode: 'Fill-in mode (enumerator / public)', _tanggal: 'Date filled in (yyyy-mm-dd)', _hari: 'Day (1 = Monday ... 7 = Sunday)', _jam: 'Hour filled in (0–23)' }; return ARSITU.lang() === 'en' ? en[k] : Engine.KONTEKS[k]; }
    function sumber(i) { // pertanyaan sebelum posisi i + variabel konteks
      const list = form.pertanyaan.slice(0, i).filter(x => !Engine.NON_INPUT[x.tipe]).map(x => ({ id: x.id, nama: x.id + ': ' + String(x.label).slice(0, 46), q: x }));
      return list.concat(Object.keys(Engine.KONTEKS).map(k => ({ id: k, nama: '⚙ ' + KTX(k), ktx: k })));
    }
    function opsiSumber(src) {
      if (!src) return null;
      if (src.ktx === '_mode') return [{ v: 'enumerator', l: 'Enumerator' }, { v: 'publik', l: L('Tautan publik', 'Public link') }];
      if (src.ktx === '_hari') return HARI();
      const q = src.q; if (!q) return null;
      if (q.tipe === 'ya_tidak') return ya;
      if (q.tipe === 'rating') return Array.from({ length: +q.max || 5 }, (_, k) => ({ v: String(k + 1), l: (k + 1) + L(' bintang', ' stars') }));
      if (q.tipe === 'skala_linear') { const a = +q.min || 0, b = +q.max || 10; return Array.from({ length: b - a + 1 }, (_, k) => ({ v: String(a + k), l: String(a + k) })); }
      return q.opsi && q.tipe !== 'matriks' ? q.opsi : null;
    }
    function opsUntuk(src) {
      if (!src) return OPS.map(o => o[0]);
      if (src.ktx === '_tanggal' || src.ktx === '_jam' || src.ktx === '_hari') return OP_ANGKA.concat(src.ktx === '_hari' ? ['salah_satu', 'bukan_salah_satu'] : []);
      if (src.ktx) return OP_TEKS;
      const t = src.q.tipe;
      if (t === 'kotakcentang') return OP_MULTI;
      if (['angka', 'desimal', 'tanggal', 'waktu', 'tanggalwaktu', 'hitung', 'rating', 'skala_linear'].includes(t)) return OP_ANGKA.concat(['rating', 'skala_linear'].includes(t) ? ['salah_satu'] : []);
      if (opsiSumber(src)) return OP_PILIHAN;
      return OP_TEKS.concat(['>', '<']);
    }
    function getPath(q, path) { let o = q; for (const k of path.split('.')) { if (o === undefined) return undefined; o = o[k]; } return o; }
    function setPath(q, path, v) { const ks = path.split('.'); let o = q; ks.slice(0, -1).forEach(k => { o = o[k]; }); if (v === undefined) delete o[ks[ks.length - 1]]; else o[ks[ks.length - 1]] = v; }
    function blok(q, path) { let lg = getPath(q, path); if (lg && lg.q && !lg.syarat) lg = { gabung: 'dan', syarat: [lg] }; if (!lg) lg = { gabung: 'dan', syarat: [] }; setPath(q, path, lg); return lg; }
    function rapikan(q, path) { const lg = getPath(q, path); if (lg && !(lg.syarat || []).length && !lg.pesan) setPath(q, path, undefined); }

    function nilaiInput(c, k, path, src) {
      const op = c.op || '=';
      const at = `data-cv="${path}|${k}"`;
      if (op === 'terisi' || op === 'kosong') return '<span class="grow"></span>';
      const os = opsiSumber(src);
      const isTgl = src && ((src.q && src.q.tipe === 'tanggal') || src.ktx === '_tanggal');
      const typ = isTgl ? 'date' : (src && ((src.q && ['angka', 'desimal', 'hitung'].includes(src.q.tipe)) || src.ktx === '_jam')) ? 'number' : 'text';
      if (op === 'antara') return `<input class="inp grow" type="${typ}" ${at} value="${esc(c.v ?? '')}" placeholder="${esc(L('dari', 'from'))}"><input class="inp grow" type="${typ}" data-cv2="${path}|${k}" value="${esc(c.v2 ?? '')}" placeholder="${esc(L('sampai', 'to'))}">`;
      if (op === 'jumlah_pilih') return `<input class="inp grow" type="number" min="1" ${at} value="${esc(c.v ?? '')}" placeholder="${esc(L('jumlah', 'count'))}">`;
      if ((op === 'salah_satu' || op === 'bukan_salah_satu') && os) {
        const sel = String(c.v || '').split(/\s*[,;|]\s*/);
        return `<div class="grow chips-sel">${os.map(o => `<button type="button" class="chip ${sel.includes(String(o.v)) ? '' : 'gray'}" data-cm="${path}|${k}" data-v="${esc(o.v)}">${esc(o.l)}</button>`).join('')}</div>`;
      }
      if (os) return `<select class="inp grow" ${at}>${UI.opts(os, c.v, 'v', 'l', L('Pilih nilai', 'Choose a value'))}</select>`;
      if (isTgl) return `<input class="inp grow" type="date" ${at} value="${esc(c.v ?? '')}">`;
      return `<input class="inp grow" type="${typ}" ${at} value="${esc(c.v ?? '')}" placeholder="${op === 'salah_satu' || op === 'bukan_salah_satu' ? L('nilai1, nilai2', 'value1, value2') : L('nilai', 'value')}">`;
    }

    /* Blok syarat generik: path = 'logika' | 'akhiri' | 'validasi' | 'opsi.2.tampil' */
    function condBlock(q, path, i, judul, kosongTeks, ekstra) {
      const lg = getPath(q, path);
      const conds = lg ? (lg.syarat || (lg.q ? [lg] : [])) : [];
      const src = sumber(path === 'validasi' || path === 'akhiri' ? i + 1 : i);
      return `<div class="lg-block" data-lb="${path}"><div class="lg-title">${esc(judul)}</div>
        ${conds.length ? '' : `<div class="help" style="margin:0 0 6px">${esc(kosongTeks)}</div>`}
        ${conds.map((c, k) => {
          const s = src.find(x => x.id === c.q);
          const ops = opsUntuk(s);
          return `<div class="lg-cond">${k ? `<div class="lg-join">${(lg.gabung === 'atau') ? L('ATAU', 'OR') : L('DAN', 'AND')}</div>` : ''}
            <div class="row" style="gap:6px"><select class="inp grow" data-cq="${path}|${k}">${UI.opts(src, c.q, 'id', 'nama', L('Pilih pertanyaan / variabel', 'Choose a question / variable'))}</select><button class="ibtn" data-cdel="${path}|${k}" title="${esc(L('Hapus syarat', 'Remove condition'))}">${I('x')}</button></div>
            <div class="row mt" style="gap:6px;align-items:flex-start"><select class="inp" style="width:42%" data-co="${path}|${k}">${ops.map(o => `<option value="${o}" ${(c.op || '=') === o ? 'selected' : ''}>${esc(OPL(o))}</option>`).join('')}</select>${nilaiInput(c, k, path, s)}</div></div>`;
        }).join('')}
        <div class="row wrap" style="gap:6px">${src.length ? `<button class="btn sm line" data-cadd="${path}">${I('plus')} ${esc(L('Syarat', 'Condition'))}</button>` : ''}
        ${conds.length > 1 ? `<div class="seg sm" style="flex:none"><button data-cg="${path}|dan" class="${lg.gabung !== 'atau' ? 'on' : ''}">${esc(L('Semua (DAN)', 'All (AND)'))}</button><button data-cg="${path}|atau" class="${lg.gabung === 'atau' ? 'on' : ''}">${esc(L('Salah satu (ATAU)', 'Any (OR)'))}</button></div>` : ''}</div>
        ${ekstra || ''}</div>`;
    }

    function tujuanBagian(i) { // bagian sesudah posisi i
      return Engine.halaman(form).filter(p => p.q && form.pertanyaan.indexOf(p.q) > i).map(p => ({ v: p.id, l: L('Lompat ke ', 'Go to ') + p.judul })).concat([{ v: '_akhir', l: L('⏹ Akhir survei (kirim)', '⏹ End of survey (submit)') }]);
    }

    function logicPanel(q, i) {
      const tj = tujuanBagian(i);
      const hasOpt = (q.opsi && ['pilihan', 'dropdown', 'kotakcentang'].includes(q.tipe));
      const n = [Engine.normLogika(q.logika), (q.opsi || []).some(o => o.lompat || o.tampil) || q.lompat_ya || q.lompat_tidak, Engine.normLogika(q.akhiri), Engine.normLogika(q.validasi)].filter(Boolean).length;
      const lanjut = L('Lanjut biasa', 'Continue normally');
      return `<details class="lg-panel" ${n || lgOpen[q.id] ? 'open' : ''} data-lp="${q.id}"><summary>${I('branch')} ${esc(L('Logika & alur', 'Logic & flow'))} ${n ? `<span class="chip">${n} ${esc(L('aktif', 'active'))}</span>` : ''}</summary>
        ${condBlock(q, 'logika', i, L('1 · Tampilkan pertanyaan ini jika', '1 · Show this question if'), L('Selalu tampil. Contoh: tampilkan "Apakah Ibu sedang hamil?" hanya jika jenis kelamin = Perempuan dan umur di antara 15–49.', 'Always shown. Example: show "Are you pregnant?" only if sex = Female and age is between 15–49.'))}
        ${hasOpt ? `<div class="lg-block"><div class="lg-title">${esc(L('2 · Per pilihan jawaban', '2 · Per answer choice'))}</div><div class="help" style="margin:0 0 6px">${esc(L('Lompat ke bagian tertentu bila opsi dipilih, dan/atau tampilkan opsi hanya bila syarat terpenuhi.', 'Jump to a section when an option is chosen, and/or show an option only when a condition holds.'))}</div>
          ${q.opsi.map((o, j) => `<div class="lg-opt"><div class="row" style="gap:6px"><b class="grow small">${esc(o.l)} <span class="muted">(${esc(o.v)})</span></b>
            <select class="inp" style="width:52%" data-oj="${j}"><option value="">${esc(lanjut)}</option>${tj.map(t => `<option value="${esc(t.v)}" ${o.lompat === t.v ? 'selected' : ''}>${esc(t.l)}</option>`).join('')}</select>
            <button class="btn sm ${o.tampil ? '' : 'line'}" data-otog="${j}" title="${esc(L('Syarat tampil opsi', 'Option display condition'))}">${I('filter')}</button></div>
            ${o.tampil ? condBlock(q, 'opsi.' + j + '.tampil', i, L('Tampilkan opsi "', 'Show option "') + o.l + L('" jika', '" if'), '') : ''}</div>`).join('')}</div>` : ''}
        ${q.tipe === 'ya_tidak' ? `<div class="lg-block"><div class="lg-title">${esc(L('2 · Lompat berdasarkan jawaban', '2 · Jump based on the answer'))}</div>
          ${[['lompat_ya', L('Jika Ya', 'If Yes')], ['lompat_tidak', L('Jika Tidak', 'If No')]].map(x => `<div class="row" style="gap:6px;margin-bottom:6px"><b class="small" style="width:80px">${esc(x[1])}</b><select class="inp grow" data-yj="${x[0]}"><option value="">${esc(lanjut)}</option>${tj.map(t => `<option value="${esc(t.v)}" ${q[x[0]] === t.v ? 'selected' : ''}>${esc(t.l)}</option>`).join('')}</select></div>`).join('')}</div>` : ''}
        ${condBlock(q, 'akhiri', i, L('3 · Akhiri survei (skrining) jika', '3 · End the survey (screening) if'), L('Tidak ada. Contoh: akhiri bila umur < 15 tahun.', 'None. Example: end if age < 15 years.'), Engine.normLogika(q.akhiri) ? `<div class="field mt"><label>${esc(L('Pesan penutup', 'Closing message'))}</label><input class="inp" data-akp value="${esc(q.akhiri.pesan || '')}" placeholder="${esc(L('Terima kasih. Survei ini ditujukan untuk ', 'Thank you. This survey is meant for '))}"></div><label class="switch"><span class="small">${esc(L('Simpan respons dengan status "tidak memenuhi kriteria"', 'Save the response with the status "not eligible"'))}</span><input type="checkbox" data-aks ${q.akhiri.status !== 'selesai' ? 'checked' : ''}></label>` : '')}
        ${condBlock(q, 'validasi', i, L('4 · Aturan validasi: jawaban dianggap benar jika', '4 · Validation rule: the answer is valid if'), L('Tidak ada aturan khusus. Contoh: tanggal HPHT ≤ tanggal pengisian.', 'No special rule. Example: date of last period ≤ date filled in.'), Engine.normLogika(q.validasi) ? `<div class="field mt"><label>${esc(L('Pesan bila tidak sesuai', 'Message when invalid'))}</label><input class="inp" data-vp value="${esc(q.validasi.pesan || '')}" placeholder="${esc(L('mis. Tanggal tidak boleh di masa depan', 'e.g. The date cannot be in the future'))}"></div>` : '')}
      </details>`;
    }

    function sectionEditor(q, i) {
      const tj = tujuanBagian(i);
      return condBlock(q, 'logika', i, L('Tampilkan bagian ini jika', 'Show this section if'), L('Selalu ditampilkan. Bila syarat tidak terpenuhi, seluruh bagian dilewati.', 'Always shown. When the condition fails, the whole section is skipped.')) +
        `<div class="lg-block"><div class="lg-title">${esc(L('Setelah bagian ini, lanjut ke', 'After this section, go to'))}</div><select class="inp" data-lanjut><option value="">${esc(L('Bagian berikutnya (urutan normal)', 'Next section (normal order)'))}</option>${tj.map(t => `<option value="${esc(t.v)}" ${q.lanjut === t.v ? 'selected' : ''}>${esc(t.l)}</option>`).join('')}</select><div class="help">${esc(L('Lompatan dari pilihan jawaban di bagian ini didahulukan.', 'Jumps from answer choices in this section take priority.'))}</div></div>`;
    }

    function hitungEditor(q, i) {
      const ids = form.pertanyaan.slice(0, i).filter(x => !Engine.NON_INPUT[x.tipe]);
      let uji = '';
      if (q.rumus) { try { Engine.parseRumus(q.rumus); uji = '<span class="chip ok">' + I('check') + esc(L('Rumus valid', 'Valid formula')) + '</span>'; } catch (e) { uji = '<span class="chip bad">' + esc(e.message) + '</span>'; } }
      return `<div class="lg-block"><div class="lg-title">${I('fx')} ${esc(L('Rumus', 'Formula'))}</div>
        <textarea class="inp mono" rows="2" data-f="rumus" placeholder="${esc(L('mis.', 'e.g.'))} minggu_antara(hpht, _tanggal)">${esc(q.rumus || '')}</textarea><div class="mt" id="rm-${q.id}">${uji}</div>
        <div class="row mt" style="gap:8px"><div class="field grow"><label>${esc(L('Desimal', 'Decimals'))}</label><input class="inp" type="number" min="0" max="6" data-n="desimal" value="${esc(q.desimal ?? 2)}"></div></div>
        <label class="switch"><span>${esc(L('Tampilkan hasil kepada pengisi', 'Show the result to the person filling in'))}</span><input type="checkbox" data-b="tampil_nilai" ${q.tampil_nilai !== false ? 'checked' : ''}></label>
        <details><summary class="small" style="cursor:pointer;font-weight:650">${esc(L('Variabel & fungsi', 'Variables & functions'))}</summary><div class="small mt">
          <div class="chips-sel">${ids.map(x => `<button type="button" class="chip gray" data-ins="${x.id}">${esc(x.id)}</button>`).join('')}${Object.keys(Engine.KONTEKS).map(k => `<button type="button" class="chip" data-ins="${k}" title="${esc(KTX(k))}">${k}</button>`).join('')}</div>
          <table class="tbl mt">${FUNGSI_BANTU().map(f => `<tr><td><code>${esc(f[0])}</code></td><td>${esc(f[1])}</td></tr>`).join('')}<tr><td><code>+ - * / ( )</code></td><td>${esc(L('aritmetika', 'arithmetic'))}</td></tr><tr><td><code>= != &lt; &gt; &amp;&amp; ||</code></td><td>${esc(L('perbandingan & logika (dalam jika)', 'comparison & logic (inside jika)'))}</td></tr></table>
          <p class="help">${esc(L('Contoh: IMT =', 'Example: BMI ='))} <code>bulat(bb / ((tb/100)*(tb/100)), 1)</code> · ${esc(L('Umur =', 'Age ='))} <code>tahun_antara(tgl_lahir, _tanggal)</code></p></div></details></div>`;
    }

        function tools(i) {
      return `<div class="qc-tools">
        <button class="btn sm line" data-act="up" ${i === 0 ? 'disabled' : ''}>${I('up')}</button>
        <button class="btn sm line" data-act="down" ${i === form.pertanyaan.length - 1 ? 'disabled' : ''}>${I('down')}</button>
        <button class="btn sm line" data-act="dup">${I('copy')} ${esc(L('Duplikat', 'Duplicate'))}</button>
        <button class="btn sm line" data-act="ins">${I('plus')} ${esc(L('Sisip di bawah', 'Insert below'))}</button>
        <span class="grow"></span>
        <button class="btn sm danger" data-act="del">${I('trash')}</button></div>`;
    }

    function getLogic(q) {
      if (q.logika && q.logika.syarat) return q.logika;
      q.logika = { gabung: 'dan', syarat: q.logika && q.logika.q ? [q.logika] : [] };
      return q.logika;
    }
    function normLogic(q) {
      const lg = getLogic(q);
      lg.syarat = lg.syarat.filter(c => c.q || c.q === '');
      if (lg.syarat.length) { lg.q = lg.syarat[0].q; } else { delete q.logika; }
    }

    function bindCard(c, i) {
      const q = form.pertanyaan[i];
      $('[data-toggle]', c).onclick = () => { open = open === i ? -1 : i; render(); };
      if (open !== i) return;
      const rerender = () => { dirty = true; render(); };
      $$('[data-f]', c).forEach(inp => {
        const k = inp.dataset.f;
        const ev = inp.tagName === 'SELECT' ? 'change' : 'input';
        inp.addEventListener(ev, () => {
          dirty = true;
          if (k === 'id') { q.id = inp.value.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_'); return; }
          if (k === 'tipe') {
            const nq = newQ(inp.value, form); nq.id = q.id; nq.label = q.label; nq.hint = q.hint; nq.wajib = q.wajib; nq.logika = q.logika; nq.akhiri = q.akhiri; nq.validasi = q.validasi;
            if (T[inp.value].opsi && q.opsi) nq.opsi = q.opsi;
            form.pertanyaan[i] = nq; render(); return;
          }
          q[k] = inp.value;
          if (k === 'label') $('.qc-lbl', c).textContent = inp.value;
        });
        if (k === 'id') inp.addEventListener('change', () => render());
      });
      $$('[data-b]', c).forEach(inp => inp.onchange = () => { q[inp.dataset.b] = inp.checked; rerender(); });
      $$('[data-n]', c).forEach(inp => inp.oninput = () => { dirty = true; q[inp.dataset.n] = inp.value === '' ? '' : Number(inp.value); });
      $$('[data-ov]', c).forEach(inp => inp.oninput = () => { const [k, j] = inp.dataset.ov.split(':'); q[k][j].v = inp.value; dirty = true; });
      $$('[data-ol]', c).forEach(inp => inp.oninput = () => { const [k, j] = inp.dataset.ol.split(':'); q[k][j].l = inp.value; dirty = true; });
      $$('[data-odel]', c).forEach(b => b.onclick = () => { const [k, j] = b.dataset.odel.split(':'); q[k].splice(j, 1); rerender(); });
      $$('[data-oadd]', c).forEach(b => b.onclick = () => { const k = b.dataset.oadd; q[k] = q[k] || []; const n = q[k].length + 1; q[k].push({ v: String(n), l: (k === 'baris' ? L('Baris ', 'Row ') : L('Opsi ', 'Option ')) + n }); rerender(); });
      $$('[data-obulk]', c).forEach(b => b.onclick = () => {
        const k = b.dataset.obulk;
        const s = UI.sheet(`<p class="small muted" style="margin-top:0">${esc(L('Satu opsi per baris. Format:', 'One option per line. Format:'))} <code>label</code> ${esc(L('atau', 'or'))} <code>${esc(L('nilai', 'value'))}|label</code>.</p><textarea class="inp" rows="8" id="bulk">${esc((q[k] || []).map(o => o.v + '|' + o.l).join('\n'))}</textarea><button class="btn block mt" id="bulk-ok">${esc(L('Terapkan', 'Apply'))}</button>`, { title: L('Tempel daftar opsi', 'Paste a list of options') });
        $('#bulk-ok', s).onclick = () => {
          q[k] = $('#bulk', s).value.split('\n').map(x => x.trim()).filter(Boolean).map((x, j) => { const p = x.split('|'); return p.length > 1 ? { v: p[0].trim(), l: p.slice(1).join('|').trim() } : { v: String(j + 1), l: x }; });
          s.remove(); rerender();
        };
      });
      // logika (generik berdasarkan path)
      const sp = v => { const [p, k] = v.split('|'); return [p, +k]; };
      $$('[data-cq]', c).forEach(x => x.onchange = () => { const [p, k] = sp(x.dataset.cq); const lg = blok(q, p); lg.syarat[k] = { q: x.value, op: '=', v: '' }; const src = sumber(i + 1).find(y => y.id === x.value); const ops = opsUntuk(src); if (!ops.includes('=')) lg.syarat[k].op = ops[0]; rerender(); });
      $$('[data-co]', c).forEach(x => x.onchange = () => { const [p, k] = sp(x.dataset.co); const cd = blok(q, p).syarat[k]; cd.op = x.value; if (['salah_satu', 'bukan_salah_satu', 'antara'].includes(x.value)) { cd.v = ''; delete cd.v2; } rerender(); });
      $$('[data-cv]', c).forEach(x => x.addEventListener(x.tagName === 'SELECT' ? 'change' : 'input', () => { const [p, k] = sp(x.dataset.cv); const cd = blok(q, p).syarat[k]; cd.v = x.type === 'number' && x.value !== '' ? Number(x.value) : x.value; dirty = true; }));
      $$('[data-cv2]', c).forEach(x => x.oninput = () => { const [p, k] = sp(x.dataset.cv2); const cd = blok(q, p).syarat[k]; cd.v2 = x.type === 'number' && x.value !== '' ? Number(x.value) : x.value; dirty = true; });
      $$('[data-cm]', c).forEach(x => x.onclick = () => { const [p, k] = sp(x.dataset.cm); const cd = blok(q, p).syarat[k]; const set = new Set(String(cd.v || '').split(/\s*[,;|]\s*/).filter(Boolean)); set.has(x.dataset.v) ? set.delete(x.dataset.v) : set.add(x.dataset.v); cd.v = Array.from(set).join(','); x.classList.toggle('gray'); dirty = true; });
      $$('[data-cdel]', c).forEach(x => x.onclick = () => { const [p, k] = sp(x.dataset.cdel); blok(q, p).syarat.splice(k, 1); if (p !== 'akhiri' && p !== 'validasi') rapikan(q, p); else if (!getPath(q, p).syarat.length) setPath(q, p, undefined); rerender(); });
      $$('[data-cadd]', c).forEach(x => x.onclick = () => { const p = x.dataset.cadd; const lg = blok(q, p); const src = sumber(p === 'akhiri' || p === 'validasi' ? i + 1 : i).filter(y => !y.ktx); const def = p === 'akhiri' || p === 'validasi' ? q.id : (src[src.length - 1] || { id: '_mode' }).id; lg.syarat.push({ q: def, op: '=', v: '' }); lgOpen[q.id] = 1; rerender(); });
      $$('[data-cg]', c).forEach(x => x.onclick = () => { const [p, g] = x.dataset.cg.split('|'); blok(q, p).gabung = g; rerender(); });
      $$('[data-oj]', c).forEach(x => x.onchange = () => { const o = q.opsi[+x.dataset.oj]; if (x.value) o.lompat = x.value; else delete o.lompat; rerender(); });
      $$('[data-otog]', c).forEach(x => x.onclick = () => { const o = q.opsi[+x.dataset.otog]; if (o.tampil) delete o.tampil; else { const src = sumber(i).filter(y => !y.ktx); o.tampil = { gabung: 'dan', syarat: [{ q: (src[src.length - 1] || { id: '_mode' }).id, op: '=', v: '' }] }; } lgOpen[q.id] = 1; rerender(); });
      $$('[data-yj]', c).forEach(x => x.onchange = () => { if (x.value) q[x.dataset.yj] = x.value; else delete q[x.dataset.yj]; rerender(); });
      const akp = $('[data-akp]', c); if (akp) akp.oninput = () => { q.akhiri.pesan = akp.value; dirty = true; };
      const aks = $('[data-aks]', c); if (aks) aks.onchange = () => { q.akhiri.status = aks.checked ? 'tidak_memenuhi' : 'selesai'; dirty = true; };
      const vp = $('[data-vp]', c); if (vp) vp.oninput = () => { q.validasi.pesan = vp.value; dirty = true; };
      const ln = $('[data-lanjut]', c); if (ln) ln.onchange = () => { if (ln.value) q.lanjut = ln.value; else delete q.lanjut; rerender(); };
      const lp = $('[data-lp]', c); if (lp) lp.addEventListener('toggle', () => { lgOpen[q.id] = lp.open ? 1 : 0; });
      $$('[data-ins]', c).forEach(x => x.onclick = () => { const ta = $('[data-f="rumus"]', c); const p0 = ta.selectionStart ?? ta.value.length; ta.value = ta.value.slice(0, p0) + x.dataset.ins + ta.value.slice(ta.selectionEnd ?? p0); q.rumus = ta.value; ta.focus(); dirty = true; });
      const rm = $('[data-f="rumus"]', c); if (rm) rm.addEventListener('input', () => { const out = $('#rm-' + q.id, c); try { Engine.parseRumus(rm.value); out.innerHTML = '<span class="chip ok">' + I('check') + esc(L('Rumus valid', 'Valid formula')) + '</span>'; } catch (e) { out.innerHTML = '<span class="chip bad">' + esc(e.message) + '</span>'; } });
      // alat
      $$('[data-act]', c).forEach(b => b.onclick = async () => {
        const a = b.dataset.act; const P = form.pertanyaan;
        if (a === 'up' && i > 0) { [P[i - 1], P[i]] = [P[i], P[i - 1]]; open = i - 1; }
        if (a === 'down' && i < P.length - 1) { [P[i + 1], P[i]] = [P[i], P[i + 1]]; open = i + 1; }
        if (a === 'dup') { const cp = JSON.parse(JSON.stringify(q)); cp.id = q.id + '_2'; while (P.some(x => x.id === cp.id)) cp.id += '_'; P.splice(i + 1, 0, cp); open = i + 1; }
        if (a === 'ins') { palette(i + 1); return; }
        if (a === 'del') { if (!(await UI.confirm(L('Hapus pertanyaan ini?', 'Delete this question?'), L('Hapus', 'Delete'), true))) return; P.splice(i, 1); open = -1; }
        rerender();
      });
    }

    function palette(at) {
      const groups = {};
      Object.keys(T).forEach(k => { const g = ARSITU.lang() === 'en' ? T[k].grupEn : T[k].grup; (groups[g] = groups[g] || []).push(k); });
      const s = UI.sheet(`<div class="palette">${Object.keys(groups).map(g => `<div class="pg">${esc(g)}</div>` + groups[g].map(k => `<button data-k="${k}"><b>${T[k].ico}</b>${esc(TL(k))}</button>`).join('')).join('')}</div>`, { title: L('Pilih jenis pertanyaan', 'Choose a question type') });
      $$('[data-k]', s).forEach(b => b.onclick = () => {
        const q = newQ(b.dataset.k, form);
        form.pertanyaan.splice(at, 0, q);
        open = at; dirty = true; s.remove(); render();
        setTimeout(() => { const c = $(`.qcard[data-i="${at}"]`, el); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
      });
    }

    /* ---------- Settings tab ---------- */
    function renderSettings(body) {
      body.innerHTML = `<div class="card">
        <div class="field"><label>${esc(L('Judul formulir *', 'Form title *'))}</label><input class="inp" data-s="judul" value="${esc(form.judul || '')}"></div>
        <div class="field"><label>${esc(L('Deskripsi / pengantar', 'Description / introduction'))}</label><textarea class="inp" rows="3" data-s="deskripsi">${esc(form.deskripsi || '')}</textarea></div>
        <div class="field"><label>Status</label><div class="seg" data-seg="status">${[['draft', 'Draft', 'Draft'], ['aktif', 'Aktif', 'Active'], ['ditutup', 'Ditutup', 'Closed']].map(x => `<button data-v="${x[0]}" class="${(form.status || 'draft') === x[0] ? 'on' : ''}">${esc(L(x[1], x[2]))}</button>`).join('')}</div>
          <div class="help">${esc(L('Hanya formulir Aktif yang tampil di perangkat enumerator dan dapat diisi lewat tautan publik.', 'Only Active forms appear on enumerator devices and accept answers from public links.'))}</div></div>
      </div>
      <div class="card"><h3>${esc(L('Pengisian', 'Filling in'))}</h3>
        <label class="switch"><span>${esc(L('Boleh diisi lewat tautan publik tanpa login (responden mandiri)', 'Allow answers from a public link without signing in (self-completion)'))}</span><input type="checkbox" data-sb="publik" ${form.publik ? 'checked' : ''}></label>
        <div class="help">${esc(L('Pengisian publik juga harus diaktifkan di Pengaturan proyek.', 'Public filling must also be turned on in the project settings.'))}</div>
        <label class="switch"><span>${esc(L('Tampilkan tombol "Isi lagi" setelah selesai', 'Show a "Fill in again" button at the end'))}</span><input type="checkbox" data-sb="boleh_ulang" ${form.boleh_ulang ? 'checked' : ''}></label>
      </div>
      <div class="card"><h3>${esc(L('Persetujuan & penutup', 'Consent & closing'))}</h3>
        <div class="field"><label>${esc(L('Teks persetujuan (informed consent)', 'Consent text (informed consent)'))}</label><textarea class="inp" rows="4" data-s="persetujuan" placeholder="${esc(L('mis. Saya bersedia berpartisipasi secara sukarela. Data saya dilindungi sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.', 'e.g. I agree to take part voluntarily. My data is protected under applicable data protection law.'))}">${esc(form.persetujuan || '')}</textarea><div class="help">${esc(L('Kosongkan bila tidak memakai persetujuan. Bila diisi, pengisi wajib mencentangnya.', 'Leave empty if not needed. When filled, people must tick it to continue.'))}</div></div>
        <div class="field"><label>${esc(L('Pesan penutup', 'Closing message'))}</label><input class="inp" data-s="penutup" value="${esc(form.penutup || '')}" placeholder="${esc(L('Jawaban Anda sudah kami terima.', 'Your answers have been received.'))}"></div>
      </div>`;
      $$('[data-s]', body).forEach(i => i.addEventListener('input', () => { form[i.dataset.s] = i.value; dirty = true; }));
      $$('[data-sb]', body).forEach(i => i.onchange = () => { form[i.dataset.sb] = i.checked; dirty = true; });
      $$('[data-seg]', body).forEach(sg => $$('button', sg).forEach(b => b.onclick = () => { form[sg.dataset.seg] = b.dataset.v; dirty = true; renderSettings(body); }));
    }

    /* ---------- Preview tab ---------- */
    function renderPreview(body) {
      body.innerHTML = '<div id="b-prev" class="prev-frame"></div>';
      Renderer.mount($('#b-prev', body), { form, project: opts.project, mode: 'enumerator', enumerator: ARSITU.email(), preview: true, onSubmit: async () => ({ preview: true }) });
    }

    render();
    return { isDirty: () => dirty };
  }

  return { mount, newQ };
})();
