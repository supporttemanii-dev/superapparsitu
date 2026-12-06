/*
 * ARsitu Collect: form engine: question types, skip logic (show-if, jumps, end survey, option filters), piping,
 * calculated fields (safe expression parser, no eval) and validation. Pure functions, no DOM.
 * Adapted from Survey Master (Anom Harjana) for general-purpose research forms.
 */
var Engine = (function () {
  'use strict';
  function L(id, en) { return (typeof ARSITU !== 'undefined' && ARSITU.lang() === 'en') ? en : id; }
  function uid(prefix) {
    var s = '';
    var chars = 'abcdefghijkmnpqrstuvwxyz23456789';
    for (var i = 0; i < 8; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return (prefix || '') + Date.now().toString(36) + s;
  }
  function round(x, d) { var p = Math.pow(10, d || 2); return Math.round((x || 0) * p) / p; }

  /* ---------- Tipe pertanyaan ---------- */
  var TYPES = {
    teks: { label: 'Jawaban singkat', en: 'Short answer', ico: 'Aa', grup: 'Teks', grupEn: 'Text' },
    paragraf: { label: 'Paragraf', en: 'Paragraph', ico: '¶', grup: 'Teks', grupEn: 'Text' },
    email: { label: 'Email', en: 'Email', ico: '@', grup: 'Teks', grupEn: 'Text' },
    telepon: { label: 'Nomor telepon', en: 'Phone number', ico: '☎', grup: 'Teks', grupEn: 'Text' },
    angka: { label: 'Bilangan bulat', en: 'Whole number', ico: '123', grup: 'Angka', grupEn: 'Numbers' },
    desimal: { label: 'Desimal', en: 'Decimal', ico: '1.5', grup: 'Angka', grupEn: 'Numbers' },
    pilihan: { label: 'Pilihan ganda (satu)', en: 'Multiple choice (one)', ico: '◉', grup: 'Pilihan', grupEn: 'Choices', opsi: true },
    kotakcentang: { label: 'Kotak centang (banyak)', en: 'Checkboxes (many)', ico: '☑', grup: 'Pilihan', grupEn: 'Choices', opsi: true },
    dropdown: { label: 'Dropdown', en: 'Dropdown', ico: '▾', grup: 'Pilihan', grupEn: 'Choices', opsi: true },
    ya_tidak: { label: 'Ya / Tidak', en: 'Yes / No', ico: '±', grup: 'Pilihan', grupEn: 'Choices' },
    rating: { label: 'Rating bintang', en: 'Star rating', ico: '★', grup: 'Skala', grupEn: 'Scales' },
    skala_linear: { label: 'Skala linear / NPS', en: 'Linear scale / NPS', ico: '⇿', grup: 'Skala', grupEn: 'Scales' },
    matriks: { label: 'Matriks / kisi pilihan', en: 'Matrix / grid', ico: '▦', grup: 'Skala', grupEn: 'Scales', opsi: true },
    tanggal: { label: 'Tanggal', en: 'Date', ico: '📅', grup: 'Waktu', grupEn: 'Date & time' },
    waktu: { label: 'Jam', en: 'Time', ico: '⏰', grup: 'Waktu', grupEn: 'Date & time' },
    tanggalwaktu: { label: 'Tanggal & jam', en: 'Date & time', ico: '🗓', grup: 'Waktu', grupEn: 'Date & time' },
    lokasi: { label: 'Lokasi GPS', en: 'GPS location', ico: '📍', grup: 'Media', grupEn: 'Media' },
    foto: { label: 'Foto / kamera', en: 'Photo / camera', ico: '📷', grup: 'Media', grupEn: 'Media' },
    tandatangan: { label: 'Tanda tangan', en: 'Signature', ico: '✍', grup: 'Media', grupEn: 'Media' },
    hitung: { label: 'Kolom hitung otomatis', en: 'Calculated field', ico: 'ƒx', grup: 'Lanjutan', grupEn: 'Advanced' },
    catatan: { label: 'Teks keterangan', en: 'Note / text', ico: 'ℹ', grup: 'Tata letak', grupEn: 'Layout' },
    halaman: { label: 'Pemisah halaman', en: 'Page / section break', ico: '⎘', grup: 'Tata letak', grupEn: 'Layout' }
  };
  var NON_INPUT = { catatan: 1, halaman: 1 };

  function opsiList(arr) {
    return arr.map(function (l, i) { return { v: String(i + 1), l: l }; });
  }

  /* =====================================================================
   *  SKIP LOGIC LANJUTAN
   *  - logika tampil per pertanyaan / per bagian (halaman)        q.logika
   *  - lompat ke bagian per opsi jawaban (atau akhiri survei)      opsi[i].lompat
   *  - setelah bagian ini lanjut ke ...                              halaman.lanjut
   *  - akhiri survei (skrining) jika syarat terpenuhi              q.akhiri {gabung, syarat, pesan}
   *  - filter opsi jawaban                                         opsi[i].tampil
   *  - piping teks {id_pertanyaan}                                 label/hint/opsi
   *  - kolom hitung otomatis                                       tipe 'hitung', q.rumus
   *  - variabel konteks: _faskes, _unit, _mode, _tanggal, _hari, _jam
   * ===================================================================== */
  var KONTEKS = {
    _enumerator: 'Email pengisi / enumerator', _mode: 'Mode pengisian (enumerator / publik)',
    _tanggal: 'Tanggal pengisian (yyyy-mm-dd)', _hari: 'Hari (1 = Senin ... 7 = Minggu)', _jam: 'Jam pengisian (0–23)'
  };
  var OPS = {
    '=': 'sama dengan', '!=': 'tidak sama dengan', '>': 'lebih dari', '<': 'kurang dari', '>=': 'paling sedikit', '<=': 'paling banyak',
    antara: 'di antara', salah_satu: 'salah satu dari', bukan_salah_satu: 'bukan salah satu dari',
    memuat: 'memuat pilihan', tidak_memuat: 'tidak memuat pilihan', jumlah_pilih: 'jumlah pilihan ≥',
    terisi: 'sudah diisi', kosong: 'kosong'
  };
  function buatKonteks(o) {
    o = o || {};
    var d = o.ts ? new Date(o.ts) : new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return {
      _enumerator: o.enumerator || '', _mode: o.mode || '',
      _tanggal: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()),
      _hari: ((d.getDay() + 6) % 7) + 1, _jam: d.getHours()
    };
  }
  function nilai(id, data, ctx) { return id && id.charAt(0) === '_' ? (ctx || {})[id] : (data || {})[id]; }
  function kosong(v) { return v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length); }
  function daftar(v) {
    if (Array.isArray(v)) return v.map(String);
    if (v === undefined || v === null) return [];
    return String(v).split(/\s*[,;|]\s*/).filter(function (x) { return x !== ''; });
  }
  function banding(a, b) {
    var x = parseFloat(a), y = parseFloat(b);
    var numA = String(a).trim() !== '' && !isNaN(x) && isFinite(a), numB = String(b).trim() !== '' && !isNaN(y) && isFinite(b);
    if (numA && numB) return x < y ? -1 : x > y ? 1 : 0;
    a = String(a); b = String(b);
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function evalCond(c, data, ctx) {
    if (!c || !c.q) return true;
    var v = nilai(c.q, data, ctx);
    var op = c.op || '=';
    if (op === 'terisi') return !kosong(v);
    if (op === 'kosong') return kosong(v);
    var arr = Array.isArray(v) ? v.map(String) : (kosong(v) ? [] : [String(v)]);
    var t = c.v;
    switch (op) {
      case '=': return arr.indexOf(String(t)) >= 0;
      case '!=': return arr.indexOf(String(t)) < 0;
      case 'memuat': return arr.indexOf(String(t)) >= 0;
      case 'tidak_memuat': return arr.indexOf(String(t)) < 0;
      case 'salah_satu': { var l = daftar(t); return arr.some(function (x) { return l.indexOf(x) >= 0; }); }
      case 'bukan_salah_satu': { var l2 = daftar(t); return !arr.some(function (x) { return l2.indexOf(x) >= 0; }); }
      case 'jumlah_pilih': return arr.length >= parseFloat(t);
      case '>': return arr.length > 0 && banding(arr[0], t) > 0;
      case '<': return arr.length > 0 && banding(arr[0], t) < 0;
      case '>=': return arr.length > 0 && banding(arr[0], t) >= 0;
      case '<=': return arr.length > 0 && banding(arr[0], t) <= 0;
      case 'antara': return arr.length > 0 && banding(arr[0], t) >= 0 && banding(arr[0], c.v2) <= 0;
      default: return true;
    }
  }
  /* logika: {gabung:'dan'|'atau', syarat:[{q,op,v,v2}]}: kompatibel dengan format lama {q,op,v} */
  function normLogika(lg) {
    if (!lg) return null;
    if (lg.syarat) return lg.syarat.filter(function (c) { return c && c.q; }).length ? lg : null;
    if (lg.q) return { gabung: 'dan', syarat: [lg] };
    return null;
  }
  function evalLogika(lg, data, ctx) {
    lg = normLogika(lg);
    if (!lg) return true;
    var conds = lg.syarat.filter(function (c) { return c && c.q; });
    var res = conds.map(function (c) { return evalCond(c, data, ctx); });
    return lg.gabung === 'atau' ? res.some(Boolean) : res.every(Boolean);
  }

  /* ---------- Bagian/halaman ---------- */
  function halaman(form) {
    var out = [], cur = { id: '_awal', judul: '', q: null, qs: [] };
    (form.pertanyaan || []).forEach(function (q) {
      if (q.tipe === 'halaman') { if (cur.qs.length || cur.q) out.push(cur); cur = { id: q.id, judul: q.label, q: q, qs: [] }; }
      else cur.qs.push(q);
    });
    if (cur.qs.length || cur.q) out.push(cur);
    return out.filter(function (p) { return p.qs.length; });
  }

  /* ---------- Filter opsi & piping ---------- */
  function opsiTampil(q, data, ctx) {
    var base = q.tipe === 'ya_tidak' ? [{ v: '1', l: L('Ya', 'Yes') }, { v: '0', l: L('Tidak', 'No') }] : (q.opsi || []);
    return base.filter(function (o) { return !o.tampil || evalLogika(o.tampil, data, ctx); });
  }
  function labelJawaban(form, id, data, ctx) {
    var v = nilai(id, data, ctx);
    if (kosong(v)) return '...';
    var q = (form.pertanyaan || []).filter(function (x) { return x.id === id; })[0];
    var lab = function (x) {
      if (!q) return String(x);
      var o = (q.tipe === 'ya_tidak' ? [{ v: '1', l: L('Ya', 'Yes') }, { v: '0', l: L('Tidak', 'No') }] : (q.opsi || [])).filter(function (o) { return String(o.v) === String(x); })[0];
      return o ? o.l : String(x);
    };
    return Array.isArray(v) ? v.map(lab).join(', ') : lab(v);
  }
  function pipe(teks, form, data, ctx, labelKonteks) {
    if (!teks || String(teks).indexOf('{') < 0) return teks;
    return String(teks).replace(/\{([A-Za-z0-9_]+)\}/g, function (m, id) {
      if (id.charAt(0) === '_' && labelKonteks && labelKonteks[id]) return labelKonteks[id];
      return labelJawaban(form, id, data, ctx);
    });
  }

  /* ---------- Kolom hitung: parser ekspresi aman (tanpa eval) ---------- */
  function hariDari(v) {
    if (v === null || v === undefined || v === '') return null;
    var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5;
  }
  function keTanggal(hari) {
    var d = new Date(hari * 864e5);
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  var FUNGSI = {
    bulat: function (x, d) { if (x === null) return null; var p = Math.pow(10, d || 0); return Math.round(x * p) / p; },
    min: function () { var a = [].slice.call(arguments).filter(function (x) { return x !== null; }); return a.length ? Math.min.apply(null, a) : null; },
    max: function () { var a = [].slice.call(arguments).filter(function (x) { return x !== null; }); return a.length ? Math.max.apply(null, a) : null; },
    abs: function (x) { return x === null ? null : Math.abs(x); },
    akar: function (x) { return x === null ? null : Math.sqrt(x); },
    jika: function (k, a, b) { return k ? a : b; },
    jumlah: function () { var a = [].slice.call(arguments).filter(function (x) { return x !== null && !isNaN(x); }); return a.length ? a.reduce(function (s, x) { return s + +x; }, 0) : null; },
    rata: function () { var a = [].slice.call(arguments).filter(function (x) { return x !== null && !isNaN(x); }); return a.length ? a.reduce(function (s, x) { return s + +x; }, 0) / a.length : null; },
    hari_antara: function (a, b) { var x = hariDari(a), y = hariDari(b); return x === null || y === null ? null : y - x; },
    minggu_antara: function (a, b) { var x = hariDari(a), y = hariDari(b); return x === null || y === null ? null : Math.floor((y - x) / 7); },
    tahun_antara: function (a, b) { var x = hariDari(a), y = hariDari(b); return x === null || y === null ? null : Math.floor((y - x) / 365.25); },
    tambah_hari: function (a, n) { var x = hariDari(a); return x === null || n === null ? null : keTanggal(x + Math.round(n)); },
    hari_ini: function () { return null; } // diganti saat evaluasi (pakai konteks _tanggal)
  };
  function tokenize(src) {
    var re = /\s*(?:(\d+(?:\.\d+)?)|'([^']*)'|"([^"]*)"|([A-Za-z_][A-Za-z0-9_]*)|(>=|<=|==|!=|&&|\|\||[-+*/^(),<>]))/g;
    var out = [], m, last = 0;
    src = String(src || '');
    while ((m = re.exec(src)) !== null) {
      if (m.index !== last && src.slice(last, m.index).trim()) throw new Error('Karakter tidak dikenal: ' + src.slice(last, m.index).trim());
      last = re.lastIndex;
      if (m[1] !== undefined) out.push({ t: 'num', v: parseFloat(m[1]) });
      else if (m[2] !== undefined || m[3] !== undefined) out.push({ t: 'str', v: m[2] !== undefined ? m[2] : m[3] });
      else if (m[4] !== undefined) out.push({ t: 'id', v: m[4] });
      else out.push({ t: 'op', v: m[5] });
    }
    if (src.slice(last).trim()) throw new Error('Karakter tidak dikenal: ' + src.slice(last).trim());
    return out;
  }
  function parse(src) {
    var tk = tokenize(src), i = 0;
    var peek = function () { return tk[i]; };
    var eat = function (v) { var t = tk[i]; if (!t || (v && t.v !== v)) throw new Error('Rumus tidak lengkap' + (v ? ', butuh "' + v + '"' : '')); i++; return t; };
    function orE() { var n = andE(); while (peek() && peek().v === '||') { i++; n = { op: '||', a: n, b: andE() }; } return n; }
    function andE() { var n = cmp(); while (peek() && peek().v === '&&') { i++; n = { op: '&&', a: n, b: cmp() }; } return n; }
    function cmp() { var n = add(); var p = peek(); if (p && p.t === 'op' && ['>', '<', '>=', '<=', '==', '!='].indexOf(p.v) >= 0) { i++; n = { op: p.v, a: n, b: add() }; } return n; }
    function add() { var n = mul(); while (peek() && (peek().v === '+' || peek().v === '-')) { var o = eat().v; n = { op: o, a: n, b: mul() }; } return n; }
    function mul() { var n = pow(); while (peek() && (peek().v === '*' || peek().v === '/')) { var o = eat().v; n = { op: o, a: n, b: pow() }; } return n; }
    function pow() { var n = un(); if (peek() && peek().v === '^') { i++; n = { op: '^', a: n, b: pow() }; } return n; }
    function un() { if (peek() && peek().v === '-') { i++; return { op: 'neg', a: un() }; } return prim(); }
    function prim() {
      var t = eat();
      if (t.t === 'num') return { num: t.v };
      if (t.t === 'str') return { str: t.v };
      if (t.t === 'id') {
        if (peek() && peek().v === '(') {
          i++; var args = [];
          if (peek() && peek().v !== ')') { args.push(orE()); while (peek() && peek().v === ',') { i++; args.push(orE()); } }
          eat(')');
          if (!FUNGSI[t.v]) throw new Error('Fungsi tidak dikenal: ' + t.v);
          return { fn: t.v, args: args };
        }
        return { id: t.v };
      }
      if (t.v === '(') { var n = orE(); eat(')'); return n; }
      throw new Error('Rumus tidak valid di dekat "' + t.v + '"');
    }
    var root = orE();
    if (i < tk.length) throw new Error('Rumus tidak valid di dekat "' + tk[i].v + '"');
    return root;
  }
  function idsRumus(src) { try { return tokenize(src).filter(function (t) { return t.t === 'id' && !FUNGSI[t.v]; }).map(function (t) { return t.v; }); } catch (e) { return []; } }
  function evalNode(n, env) {
    if (n.num !== undefined) return n.num;
    if (n.str !== undefined) return n.str;
    if (n.id !== undefined) {
      var v = env(n.id);
      if (v === undefined || v === null || v === '' || Array.isArray(v) && !v.length) return null;
      if (Array.isArray(v)) return v.length;
      return (typeof v === 'number' || (String(v).trim() !== '' && !isNaN(v))) ? parseFloat(v) : v;
    }
    if (n.fn) {
      if (n.fn === 'jika') { var k = evalNode(n.args[0], env); return evalNode(k ? n.args[1] : n.args[2], env); }
      if (n.fn === 'hari_ini') return env('_tanggal');
      return FUNGSI[n.fn].apply(null, n.args.map(function (a) { return evalNode(a, env); }));
    }
    var a = evalNode(n.a, env);
    if (n.op === 'neg') return a === null ? null : -a;
    var b = evalNode(n.b, env);
    switch (n.op) {
      case '&&': return a && b; case '||': return a || b;
      case '==': return a == b; case '!=': return a != b;
      case '>': return a !== null && b !== null && a > b; case '<': return a !== null && b !== null && a < b;
      case '>=': return a !== null && b !== null && a >= b; case '<=': return a !== null && b !== null && a <= b;
    }
    if (a === null || b === null) return null;
    switch (n.op) {
      case '+': return a + b; case '-': return a - b; case '*': return a * b;
      case '/': return b === 0 ? null : a / b; case '^': return Math.pow(a, b);
    }
    return null;
  }
  function hitungSemua(form, data, ctx) {
    (form.pertanyaan || []).forEach(function (q) {
      if (q.tipe !== 'hitung' || !q.rumus) return;
      var r = null;
      try { r = evalNode(parse(q.rumus), function (id) { return nilai(id, data, ctx); }); } catch (e) { r = null; }
      if (typeof r === 'boolean') r = r ? 1 : 0;
      if (typeof r === 'number') { if (!isFinite(r)) r = null; else { var p = Math.pow(10, q.desimal === undefined || q.desimal === '' ? 2 : +q.desimal); r = Math.round(r * p) / p; } }
      if (r === null || r === '') delete data[q.id]; else data[q.id] = r;
    });
    return data;
  }

  /* ---------- Alur pengisian: bagian yang dilalui, lompatan, akhir survei ---------- */
  function qTampil(q, data, ctx) { return evalLogika(q.logika, data, ctx); }
  function alur(form, data, ctx) {
    var pg = halaman(form), path = [], ended = null, i = 0, guard = 0;
    while (i < pg.length && guard++ < 1000) {
      var p = pg[i];
      if (p.q && !evalLogika(p.q.logika, data, ctx)) { i++; continue; }
      path.push(i);
      var jump = null;
      for (var k = 0; k < p.qs.length; k++) {
        var q = p.qs[k];
        if (Core_NON_INPUT[q.tipe] && q.tipe !== 'catatan') continue;
        if (!qTampil(q, data, ctx)) continue;
        if (q.akhiri && normLogika(q.akhiri) && evalLogika(q.akhiri, data, ctx)) { ended = { q: q.id, idx: k, pesan: q.akhiri.pesan || L('Terima kasih. Berdasarkan jawaban Anda, survei ini selesai sampai di sini.', 'Thank you. Based on your answers, the survey ends here.'), status: q.akhiri.status || 'tidak_memenuhi' }; break; }
        if (!jump && (q.opsi || q.tipe === 'ya_tidak') && !kosong(data[q.id])) {
          var sel = Array.isArray(data[q.id]) ? data[q.id].map(String) : [String(data[q.id])];
          (q.opsi || []).forEach(function (o) { if (!jump && o.lompat && sel.indexOf(String(o.v)) >= 0) jump = o.lompat; });
          if (!jump && q.tipe === 'ya_tidak' && q.lompat_ya && sel[0] === '1') jump = q.lompat_ya;
          if (!jump && q.tipe === 'ya_tidak' && q.lompat_tidak && sel[0] === '0') jump = q.lompat_tidak;
        }
      }
      if (ended) break;
      if (!jump && p.q && p.q.lanjut) jump = p.q.lanjut;
      if (jump === '_akhir') return { path: path, ended: null, selesaiDi: i, pages: pg };
      if (jump) {
        var t = -1;
        for (var j = 0; j < pg.length; j++) if (pg[j].id === jump) t = j;
        if (t > i) { i = t; continue; }
      }
      i++;
    }
    return { path: path, ended: ended, selesaiDi: path.length ? path[path.length - 1] : -1, pages: pg };
  }
  var Core_NON_INPUT = { catatan: 1, halaman: 1 };

  /* Pertanyaan yang aktif (dilalui & tampil) untuk data tertentu */
  function aktif(form, data, ctx) {
    var a = alur(form, data, ctx), out = {};
    a.path.forEach(function (pi) {
      var p = a.pages[pi];
      for (var k = 0; k < p.qs.length; k++) {
        var q = p.qs[k];
        if (a.ended && pi === a.path[a.path.length - 1] && k > a.ended.idx) break;
        if (qTampil(q, data, ctx)) out[q.id] = q;
      }
    });
    return { q: out, alur: a };
  }
  /* Hapus jawaban yang tidak lagi relevan (bagian dilewati / pertanyaan tersembunyi / opsi tersaring) */
  function bersihkan(form, data, ctx) {
    // diulang agar jawaban yang tersembunyi tidak ikut memengaruhi logika berikutnya
    var cur = Object.assign({}, data), prev = '';
    for (var n = 0; n < 4; n++) {
      cur = bersihkanSekali(form, Object.assign({}, data, pick(cur, form)), ctx, cur);
      var sig = JSON.stringify(cur);
      if (sig === prev) break;
      prev = sig;
      data = cur;
    }
    return cur;
  }
  function pick(cur) { return cur; }
  function bersihkanSekali(form, data, ctx) {
    hitungSemua(form, data, ctx);
    var ak = aktif(form, data, ctx), out = {};
    Object.keys(ak.q).forEach(function (id) {
      var q = ak.q[id];
      if (NON_INPUT[q.tipe] || kosong(data[id])) return;
      var v = data[id];
      if ((q.opsi || q.tipe === 'ya_tidak') && q.tipe !== 'matriks') {
        var ok = opsiTampil(q, data, ctx).map(function (o) { return String(o.v); });
        if (q.lainnya) ok.push('lainnya');
        if (Array.isArray(v)) v = v.filter(function (x) { return ok.indexOf(String(x)) >= 0; });
        else if (ok.indexOf(String(v)) < 0) v = undefined;
        if (kosong(v)) return;
      }
      out[id] = v;
      if (data[id + '_lain']) out[id + '_lain'] = data[id + '_lain'];
    });
    if (ak.alur.ended) out._akhir = ak.alur.ended.q;
    return out;
  }

  /* ---------- Validasi jawaban (dipakai klien & server) ---------- */
  function validate(schema, data, opts) {
    opts = opts || {};
    var ctx = opts.ctx || {};
    var errs = {};
    data = bersihkan(schema, data, ctx);
    var ak = aktif(schema, data, ctx);
    var hanya = opts.hanya; // daftar id (validasi per halaman)
    Object.keys(ak.q).forEach(function (id) {
      var q = ak.q[id];
      if (NON_INPUT[q.tipe] || q.tipe === 'hitung') return;
      if (hanya && hanya.indexOf(id) < 0) return;
      var v = data[q.id];
      var empty = kosong(v) ||
        (q.tipe === 'matriks' && (typeof v !== 'object' || Object.keys(v || {}).length < (q.baris || []).length));
      if (q.wajib && empty && !opts.abaikanWajib) { errs[q.id] = L('Wajib diisi', 'Required'); return; }
      if (empty) return;
      if ((q.tipe === 'angka' || q.tipe === 'desimal')) {
        var n = parseFloat(v);
        if (isNaN(n)) errs[q.id] = L('Harus berupa angka', 'Must be a number');
        else if (q.tipe === 'angka' && Math.round(n) !== n) errs[q.id] = L('Harus bilangan bulat', 'Must be a whole number');
        else if (q.min !== undefined && q.min !== '' && n < q.min) errs[q.id] = L('Minimal ', 'At least ') + q.min;
        else if (q.max !== undefined && q.max !== '' && n > q.max) errs[q.id] = L('Maksimal ', 'At most ') + q.max;
      }
      if (q.tipe === 'tanggal' && ((q.min && v < q.min) || (q.max && v > q.max))) errs[q.id] = L('Tanggal di luar rentang yang diizinkan', 'Date outside the allowed range');
      if (q.tipe === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) errs[q.id] = L('Format email tidak valid', 'Invalid email address');
      if (q.tipe === 'telepon' && !/^[+0-9 \-]{8,16}$/.test(v)) errs[q.id] = L('Nomor telepon tidak valid', 'Invalid phone number');
      if ((q.tipe === 'teks' || q.tipe === 'paragraf') && q.max && String(v).length > q.max) errs[q.id] = L('Maksimal ', 'At most ') + q.max + L(' karakter', ' characters');
      if (q.tipe === 'kotakcentang') {
        var c = Array.isArray(v) ? v.length : 1;
        if (q.min_pilih && c < q.min_pilih) errs[q.id] = L('Pilih minimal ', 'Choose at least ') + q.min_pilih;
        if (q.max_pilih && c > q.max_pilih) errs[q.id] = L('Pilih maksimal ', 'Choose at most ') + q.max_pilih;
      }
      if (q.validasi && normLogika(q.validasi) && !evalLogika(q.validasi, data, ctx)) errs[q.id] = q.validasi.pesan || L('Jawaban tidak sesuai ketentuan', 'The answer does not meet the rule');
    });
    return errs;
  }

  /* ---------- Pemeriksa logika (untuk form builder) ---------- */
  function periksaLogika(form) {
    var Q = form.pertanyaan || [], idx = {}, out = [];
    Q.forEach(function (q, i) { idx[q.id] = i; });
    var pg = halaman(form), pidx = {};
    pg.forEach(function (p, i) { pidx[p.id] = i; });
    var cekRef = function (q, lg, label) {
      lg = normLogika(lg);
      if (!lg) return;
      lg.syarat.forEach(function (c) {
        if (c.q.charAt(0) === '_') { if (!KONTEKS[c.q]) out.push({ jenis: 'galat', q: q.id, pesan: label + ': variabel konteks "' + c.q + '" tidak dikenal' }); return; }
        if (idx[c.q] === undefined) out.push({ jenis: 'galat', q: q.id, pesan: label + ': merujuk pertanyaan "' + c.q + '" yang tidak ada' });
        else if (idx[c.q] >= idx[q.id] && label.indexOf('validasi') < 0 && label.indexOf('akhiri') < 0) out.push({ jenis: 'galat', q: q.id, pesan: label + ': merujuk "' + c.q + '" yang berada sesudahnya' });
        else if (['antara'].indexOf(c.op) >= 0 && (c.v === '' || c.v2 === '' || c.v === undefined || c.v2 === undefined)) out.push({ jenis: 'peringatan', q: q.id, pesan: label + ': batas "di antara" belum lengkap' });
        else if (['terisi', 'kosong'].indexOf(c.op) < 0 && (c.v === '' || c.v === undefined)) out.push({ jenis: 'peringatan', q: q.id, pesan: label + ': nilai syarat masih kosong' });
      });
    };
    Q.forEach(function (q) {
      cekRef(q, q.logika, q.tipe === 'halaman' ? 'Logika bagian' : 'Logika tampil');
      cekRef(q, q.akhiri, 'Syarat akhiri survei');
      cekRef(q, q.validasi, 'Aturan validasi');
      (q.opsi || []).forEach(function (o) {
        if (o.tampil) cekRef(q, o.tampil, 'Filter opsi "' + o.l + '"');
        if (o.lompat && o.lompat !== '_akhir') {
          if (pidx[o.lompat] === undefined) out.push({ jenis: 'galat', q: q.id, pesan: 'Opsi "' + o.l + '": tujuan lompat tidak ditemukan' });
          else if (idx[o.lompat] <= idx[q.id]) out.push({ jenis: 'galat', q: q.id, pesan: 'Opsi "' + o.l + '": lompat mundur tidak diizinkan (mencegah alur berputar)' });
        }
      });
      if (q.tipe === 'halaman' && q.lanjut && q.lanjut !== '_akhir') {
        if (pidx[q.lanjut] === undefined) out.push({ jenis: 'galat', q: q.id, pesan: 'Bagian "' + q.label + '": tujuan "lanjut ke" tidak ditemukan' });
        else if (idx[q.lanjut] <= idx[q.id]) out.push({ jenis: 'galat', q: q.id, pesan: 'Bagian "' + q.label + '": lanjut ke bagian sebelumnya tidak diizinkan' });
      }
      if (q.tipe === 'hitung') {
        if (!q.rumus) out.push({ jenis: 'galat', q: q.id, pesan: 'Kolom hitung belum memiliki rumus' });
        else {
          try { parse(q.rumus); } catch (e) { out.push({ jenis: 'galat', q: q.id, pesan: 'Rumus: ' + e.message }); }
          idsRumus(q.rumus).forEach(function (r) {
            if (r.charAt(0) === '_') { if (!KONTEKS[r]) out.push({ jenis: 'galat', q: q.id, pesan: 'Rumus: variabel "' + r + '" tidak dikenal' }); }
            else if (idx[r] === undefined) out.push({ jenis: 'galat', q: q.id, pesan: 'Rumus: pertanyaan "' + r + '" tidak ada' });
            else if (idx[r] >= idx[q.id]) out.push({ jenis: 'galat', q: q.id, pesan: 'Rumus: "' + r + '" berada sesudah kolom hitung' });
          });
        }
      }
      ['label', 'hint'].forEach(function (f) {
        String(q[f] || '').replace(/\{([A-Za-z0-9_]+)\}/g, function (m, id) {
          if (id.charAt(0) === '_') { if (!KONTEKS[id]) out.push({ jenis: 'peringatan', q: q.id, pesan: 'Teks memakai {' + id + '} yang tidak dikenal' }); }
          else if (idx[id] === undefined) out.push({ jenis: 'peringatan', q: q.id, pesan: 'Teks memakai {' + id + '} yang tidak ada' });
          else if (idx[id] >= idx[q.id]) out.push({ jenis: 'peringatan', q: q.id, pesan: 'Teks memakai {' + id + '} yang muncul sesudahnya' });
          return m;
        });
      });
    });
    // bagian yang tidak pernah dapat dicapai karena semua jalur melompatinya
    var dapat = {}; if (pg.length) dapat[0] = true;
    pg.forEach(function (p, i) {
      if (!dapat[i]) return;
      var tujuan = [], defaultJump = p.q && p.q.lanjut, adaOpsiLompat = false, semuaOpsiLompat = true;
      p.qs.forEach(function (q) {
        (q.opsi || []).forEach(function (o) { if (o.lompat) { adaOpsiLompat = true; tujuan.push(o.lompat); } });
      });
      if (defaultJump) tujuan.push(defaultJump); else tujuan.push(i + 1 < pg.length ? pg[i + 1].id : '_akhir');
      if (p.q && normLogika(p.q.logika) && i + 1 < pg.length) tujuan.push(pg[i + 1].id); // bagian bersyarat bisa dilewati
      tujuan.forEach(function (t) { if (pidx[t] !== undefined) dapat[pidx[t]] = true; });
      if (!defaultJump && i + 1 < pg.length) dapat[i + 1] = true;
      // jika ada bagian sebelumnya yang bersyarat, bagian sesudahnya tetap terjangkau
    });
    pg.forEach(function (p, i) { if (!dapat[i]) out.push({ jenis: 'peringatan', q: p.id, pesan: 'Bagian "' + (p.judul || 'Awal') + '" tidak pernah dilalui oleh alur saat ini' }); });
    return out;
  }
  return {
    TYPES: TYPES, NON_INPUT: NON_INPUT, KONTEKS: KONTEKS, OPS: OPS, uid: uid, round: round, opsiList: opsiList,
    buatKonteks: buatKonteks, halaman: halaman, opsiTampil: opsiTampil, pipe: pipe, labelJawaban: labelJawaban,
    parseRumus: parse, idsRumus: idsRumus, hitungSemua: hitungSemua, alur: alur, aktif: aktif, bersihkan: bersihkan,
    periksaLogika: periksaLogika, evalCond: evalCond, normLogika: normLogika, evalLogika: evalLogika, validate: validate
  };
})();
if (typeof module !== 'undefined') module.exports = Engine;
