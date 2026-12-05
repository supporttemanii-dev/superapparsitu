/* ARsitu Collect: response data helpers: columns, labels, codebook, CSV/Excel export, hand-off to ARsitu Stats and ARsitu Q */
const Data = (() => {
  const META = ['_uuid', '_dikirim', '_mulai', '_selesai', '_enumerator', '_status', '_perangkat', '_versi_form'];
  const META_L = () => ({ _uuid: 'ID', _dikirim: L('Dikirim', 'Submitted'), _mulai: L('Mulai', 'Started'), _selesai: L('Selesai', 'Finished'), _enumerator: 'Enumerator', _status: 'Status', _perangkat: L('Perangkat', 'Device'), _versi_form: L('Versi formulir', 'Form version') });
  const YA = () => [{ v: '1', l: L('Ya', 'Yes') }, { v: '0', l: L('Tidak', 'No') }];

  // question-level columns, in form order (matrix rows -> one column each)
  function columns(form) {
    const out = [];
    (form.pertanyaan || []).forEach(q => {
      if (q.tipe === 'halaman' || q.tipe === 'catatan') return;
      if (q.tipe === 'matriks') { (q.baris || []).forEach(b => out.push({ key: q.id + '__' + b.v, q, row: b, label: q.label + ': ' + b.l })); return; }
      out.push({ key: q.id, q, label: q.label });
      if (q.lainnya) out.push({ key: q.id + '_lain', q: { id: q.id + '_lain', tipe: 'teks' }, label: q.label + ' (' + L('lainnya', 'other') + ')' });
    });
    return out;
  }
  function options(q) { return q.tipe === 'ya_tidak' ? YA() : (q.opsi || []).concat(q.lainnya ? [{ v: 'lainnya', l: L('Lainnya', 'Other') }] : []); }
  function label(col, v) {
    if (v === '' || v === null || v === undefined) return '';
    const q = col.q;
    if (q.tipe === 'kotakcentang') { const m = {}; options(q).forEach(o => { m[String(o.v)] = o.l; }); return String(v).split(/\s+/).filter(Boolean).map(x => m[x] || x).join('; '); }
    if (q.tipe === 'pilihan' || q.tipe === 'dropdown' || q.tipe === 'ya_tidak' || q.tipe === 'matriks') { const o = options(q).find(o => String(o.v) === String(v)); return o ? o.l : v; }
    return v;
  }
  const isNumeric = q => ['angka', 'desimal', 'hitung', 'rating', 'skala_linear'].includes(q.tipe);
  function csvCell(v) { v = v === null || v === undefined ? '' : String(v); return /[",\n\r;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function table(form, rows, mode, opts) {
    opts = opts || {};
    const cols = columns(form), meta = opts.meta === false ? [] : META;
    const head = meta.map(m => (mode === 'label' ? META_L()[m] : m)).concat(cols.map(c => (mode === 'label' ? c.label : c.key)));
    const body = rows.map(r => meta.map(m => r[m]).concat(cols.map(c => {
      const v = r[c.key];
      if (mode === 'label') return label(c, v);
      if (mode === 'analysis') return isNumeric(c.q) || ['tanggal', 'waktu', 'tanggalwaktu'].includes(c.q.tipe) ? v : label(c, v);
      return v;
    })));
    return { head, body };
  }
  function toCSV(form, rows, mode, opts) { const t = table(form, rows, mode, opts); return '﻿' + [t.head].concat(t.body).map(r => r.map(csvCell).join(',')).join('\r\n'); }
  function codebook(form) {
    const out = [['variabel', 'label', 'jenis', 'nilai', 'arti']];
    columns(form).forEach(c => {
      const ops = c.q.tipe === 'kotakcentang' || c.q.tipe === 'pilihan' || c.q.tipe === 'dropdown' || c.q.tipe === 'ya_tidak' || c.q.tipe === 'matriks' ? options(c.q) : [];
      if (!ops.length) out.push([c.key, c.label, c.q.tipe, '', '']);
      ops.forEach((o, i) => out.push(i ? ['', '', '', o.v, o.l] : [c.key, c.label, c.q.tipe, o.v, o.l]));
    });
    return out;
  }
  const safe = s => String(s || 'data').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_').slice(0, 80);
  async function exportFile(form, rows, kind) {
    const name = safe(form.judul) + '_' + fmt.today();
    if (kind === 'csv' || kind === 'csv-label') { UI.download(name + (kind === 'csv-label' ? '_label' : '') + '.csv', new Blob([toCSV(form, rows, kind === 'csv' ? 'code' : 'label')], { type: 'text/csv;charset=utf-8' })); return; }
    if (kind === 'json') { UI.download(name + '.json', new Blob([JSON.stringify({ form, rows }, null, 2)], { type: 'application/json' })); return; }
    await Lib.xlsx();
    const wb = XLSX.utils.book_new();
    const t1 = table(form, rows, 'code'), t2 = table(form, rows, 'label');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([t1.head].concat(t1.body)), L('data_kode', 'data_codes'));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([t2.head].concat(t2.body)), L('data_label', 'data_labels'));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(codebook(form)), 'codebook');
    XLSX.writeFile(wb, name + '.xlsx');
  }
  // open the data in ARsitu Stats (categories as labels, numbers as numbers)
  function toStats(form, rows) {
    const csv = toCSV(form, rows.filter(r => r._status !== 'tidak_memenuhi'), 'analysis', { meta: false }).replace(/^﻿/, '');
    try { localStorage.setItem('arsitu.handoff.stats', JSON.stringify({ name: form.judul, csv, t: Date.now() })); } catch (e) { UI.toast(L('Data terlalu besar untuk dikirim langsung. Unduh CSV lalu impor di ARsitu Stats.', 'The data is too large to hand over. Download the CSV and import it in ARsitu Stats.'), 'bad'); return; }
    ARSITU.log('export', 'collect > stats ' + form.judul, 'collect');
    window.open(ARSITU.base + 'stats/', '_blank');
  }
  // open-ended answers (+ attributes) to ARsitu Q as a survey table
  function toQ(form, rows) {
    const cols = columns(form), text = cols.filter(c => c.q.tipe === 'paragraf' || c.q.tipe === 'teks').filter(c => !c.q.pii);
    if (!text.filter(c => c.q.tipe === 'paragraf').length && !text.length) { UI.toast(L('Formulir ini tidak memiliki pertanyaan teks.', 'This form has no text questions.'), 'bad'); return; }
    const attrs = cols.filter(c => ['pilihan', 'dropdown', 'ya_tidak', 'angka', 'hitung'].includes(c.q.tipe) && !c.q.pii);
    const use = [{ key: '_uuid', label: 'id' }].concat(attrs).concat(text);
    const csv = [use.map(c => c.key)].concat(rows.map(r => use.map(c => (c.q ? label(c, r[c.key]) : r[c.key])))).map(r => r.map(csvCell).join(',')).join('\r\n');
    try { localStorage.setItem('arsitu.handoff.q', JSON.stringify({ name: form.judul, csv, t: Date.now() })); } catch (e) { UI.toast(L('Data terlalu besar. Unduh CSV lalu impor di ARsitu Q.', 'The data is too large. Download the CSV and import it in ARsitu Q.'), 'bad'); return; }
    ARSITU.log('export', 'collect > q ' + form.judul, 'collect');
    window.open(ARSITU.base + 'q/', '_blank');
  }
  return { META, META_L, columns, options, label, isNumeric, toCSV, codebook, exportFile, toStats, toQ, table };
})();
