/**
 * ARsitu Collect — Konektor Data (Data Connector)
 *
 * Skrip ini berjalan di Google Drive MILIK PEMILIK PROYEK, terikat pada spreadsheet salinan template
 * "ARsitu Collect – Data Proyek". Formulir, jawaban responden, foto, tanda tangan, dan tugas proyek disimpan
 * di spreadsheet dan folder Drive ini. Server pusat ARsitu tidak pernah menerima data tersebut: server pusat hanya
 * ditanya "siapa pengguna sesi ini dan apa perannya di proyek ini" (lihat fungsi cekAkses_).
 *
 * This script runs in the PROJECT OWNER'S own Google Drive. Forms, responses, files and tasks are stored here.
 * The ARsitu central server never receives them; it only answers who a session belongs to and their project role.
 *
 * Cara pakai (pemilik proyek), rincian di aplikasi: Collect > Proyek > Pengaturan > Hubungkan penyimpanan
 *   1. Buka tautan "Salin template" dari aplikasi ARsitu Collect (File > Buat salinan).
 *   2. Di spreadsheet salinan: menu ARsitu > Siapkan konektor (izinkan akses).
 *   3. Ekstensi > Apps Script > Terapkan > Deployment baru > Aplikasi web
 *      Jalankan sebagai: Saya · Yang memiliki akses: Siapa saja > Terapkan. Salin URL berakhiran /exec.
 *   4. Tempel URL itu di ARsitu Collect > Pengaturan proyek > Konektor Data, lalu tekan Hubungkan.
 *
 * Copyright (c) 2026 Anom Harjana & Rita Primayuni. ARsitu.
 */

// URL server pusat ARsitu (diisi oleh admin ARsitu pada template; pemilik proyek tidak perlu mengubahnya)
var CENTRAL_URL = '';

var KONEKTOR_VERSION = '1.0.0';
var SH_INFO = '_info', SH_FORMS = 'formulir', SH_TASKS = 'tugas', SH_LOG = 'log', SH_TRASH = 'terhapus';
var FORM_COLS = ['id', 'judul', 'status', 'versi', 'publik', 'definisi', 'dibuat', 'diubah', 'diubah_oleh'];
var TASK_COLS = ['id', 'judul', 'deskripsi', 'status', 'pic', 'tenggat', 'prioritas', 'target', 'capaian', 'id_formulir', 'urutan', 'dibuat', 'diubah', 'diubah_oleh'];
var META_COLS = ['_uuid', '_dikirim', '_mulai', '_selesai', '_enumerator', '_status', '_perangkat', '_versi_form'];
var CAN = {
  formsRead: ['owner', 'manager', 'enumerator', 'viewer'],
  formsWrite: ['owner', 'manager'],
  submit: ['owner', 'manager', 'enumerator'],
  dataRead: ['owner', 'manager', 'viewer'],
  dataWrite: ['owner', 'manager'],
  tasksRead: ['owner', 'manager', 'enumerator', 'viewer'],
  tasksWrite: ['owner', 'manager']
};

// ------------------------------------------------------------------------------------------ menu & setup
function onOpen() {
  SpreadsheetApp.getUi().createMenu('ARsitu')
    .addItem('1. Siapkan konektor', 'siapkanKonektor')
    .addItem('2. Cara menerbitkan (deploy)', 'caraDeploy')
    .addItem('Status konektor', 'statusKonektor')
    .addSeparator()
    .addItem('Putuskan dari proyek ARsitu', 'putuskanProyek')
    .addToUi();
}
function props_() { return PropertiesService.getScriptProperties(); }
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(name, header) {
  var ss = ss_(), sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (header && sh.getLastRow() === 0) { sh.appendRow(header); sh.setFrozenRows(1); sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#E6F3F2'); }
  return sh;
}
// A copy of the template must never reuse the template's (or another copy's) project link or folder
function ensureOwnCopy_() {
  var p = props_(), id = ss_().getId(), was = p.getProperty('SS_ID');
  if (was && was !== id) { ['PROJECT_ID', 'OWNER', 'FOLDER_ID'].forEach(function (k) { p.deleteProperty(k); }); }
  p.setProperty('SS_ID', id);
}
function siapkanKonektor() {
  ensureOwnCopy_();
  var ss = ss_(), p = props_();
  var info = sheet_(SH_INFO, ['kunci', 'nilai']);
  sheet_(SH_FORMS, FORM_COLS);
  sheet_(SH_TASKS, TASK_COLS);
  sheet_(SH_LOG, ['waktu', 'email', 'aksi', 'keterangan']);
  sheet_(SH_TRASH, ['waktu_hapus', 'dihapus_oleh', 'id_formulir', 'uuid', 'data_json']);
  if (!p.getProperty('FOLDER_ID')) {
    var parent = DriveApp.getFileById(ss.getId()).getParents();
    var name = 'ARsitu Collect – Berkas (' + ss.getName() + ')';
    var folder = parent.hasNext() ? parent.next().createFolder(name) : DriveApp.createFolder(name);
    p.setProperty('FOLDER_ID', folder.getId());
  }
  try { ss.getSheetByName(SH_FORMS).hideColumns(6); } catch (x) { /* optional */ }
  writeInfo_();
  var msg = 'Konektor siap.\n\nLangkah berikutnya: Ekstensi > Apps Script > Terapkan > Deployment baru > Aplikasi web.\n' +
    'Jalankan sebagai: Saya. Yang memiliki akses: Siapa saja. Salin URL /exec ke ARsitu Collect.';
  try { SpreadsheetApp.getUi().alert('ARsitu', msg, SpreadsheetApp.getUi().ButtonSet.OK); } catch (x) { Logger.log(msg); }
  if (!CENTRAL_URL) Logger.log('PERINGATAN: CENTRAL_URL kosong. Isi dengan URL server pusat ARsitu.');
  return 'OK';
}
function writeInfo_() {
  var sh = sheet_(SH_INFO, ['kunci', 'nilai']), p = props_();
  var rows = [['aplikasi', 'ARsitu Collect – Konektor Data ' + KONEKTOR_VERSION], ['proyek_arsitu', p.getProperty('PROJECT_ID') || '(belum terhubung)'],
    ['pemilik', p.getProperty('OWNER') || ''], ['folder_berkas', p.getProperty('FOLDER_ID') ? 'https://drive.google.com/drive/folders/' + p.getProperty('FOLDER_ID') : ''],
    ['url_aplikasi_web', ScriptApp.getService().getUrl() || '(belum diterbitkan)'], ['server_pusat', CENTRAL_URL || '(kosong)'],
    ['catatan', 'Jangan mengubah nama lembar atau baris judul. Lembar data_<id> berisi jawaban per formulir.']];
  sh.getRange(1, 1, sh.getMaxRows(), 2).clearContent();
  sh.getRange(1, 1, 1, 2).setValues([['kunci', 'nilai']]);
  sh.getRange(2, 1, rows.length, 2).setValues(rows);
}
function caraDeploy() {
  var html = HtmlService.createHtmlOutput('<div style="font-family:Arial;font-size:13px;line-height:1.5">' +
    '<ol><li>Buka <b>Ekstensi &gt; Apps Script</b>.</li><li>Klik <b>Terapkan &gt; Deployment baru</b>.</li>' +
    '<li>Pilih jenis <b>Aplikasi web</b> (ikon roda gigi).</li><li><b>Jalankan sebagai: Saya</b>; <b>Yang memiliki akses: Siapa saja</b>.</li>' +
    '<li>Klik <b>Terapkan</b>, izinkan akses, lalu salin <b>URL aplikasi web</b> (berakhiran /exec).</li>' +
    '<li>Tempel di ARsitu Collect &gt; proyek &gt; Pengaturan &gt; Konektor Data &gt; <b>Hubungkan</b>.</li></ol>' +
    '<p>Setelah memperbarui kode, pakai <b>Terapkan &gt; Kelola deployment &gt; Edit &gt; Versi baru</b> agar URL tetap sama.</p></div>').setWidth(460).setHeight(330);
  SpreadsheetApp.getUi().showModalDialog(html, 'Menerbitkan Konektor ARsitu');
}
function statusKonektor() {
  var p = props_(), s = 'Proyek: ' + (p.getProperty('PROJECT_ID') || '(belum terhubung)') + '\nPemilik: ' + (p.getProperty('OWNER') || '-') +
    '\nURL aplikasi web: ' + (ScriptApp.getService().getUrl() || '(belum diterbitkan)') + '\nServer pusat: ' + (CENTRAL_URL || '(kosong)') + '\nVersi: ' + KONEKTOR_VERSION;
  try { SpreadsheetApp.getUi().alert('Status konektor', s, SpreadsheetApp.getUi().ButtonSet.OK); } catch (x) { Logger.log(s); }
}
function putuskanProyek() {
  var ui = SpreadsheetApp.getUi();
  if (ui.alert('Putuskan dari proyek?', 'Data di spreadsheet ini tetap aman. Aplikasi ARsitu tidak bisa lagi membaca/menulis ke sini sampai dihubungkan ulang.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  props_().deleteProperty('PROJECT_ID'); props_().deleteProperty('OWNER'); writeInfo_();
}

// ------------------------------------------------------------------------------------------ routing
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet(e) {
  var p = props_();
  // Opened by the project owner from ARsitu Collect right after the automatic installation: Google first asks the owner
  // to authorise the connector, then this page prepares the sheets and the files folder.
  if (e && e.parameter && e.parameter.setup) {
    var ok = true, msg = '';
    try { siapkanKonektor(); } catch (x) { ok = false; msg = String(x && x.message || x); }
    return HtmlService.createHtmlOutput('<div style="font-family:Arial,sans-serif;max-width:460px;margin:60px auto;text-align:center;color:#0B2A2C">' +
      '<div style="font-size:26px;margin-bottom:8px"><b style="color:#0E8C86">AR</b><span style="font-weight:300">situ</span> Collect</div>' +
      (ok ? '<h2 style="color:#0E8C86">Konektor Data siap ✓</h2><p>Tutup tab ini dan kembali ke ARsitu Collect. Aplikasi akan menyelesaikan sisanya secara otomatis.</p><p style="color:#557072;font-size:13px">Connector ready. Close this tab and return to ARsitu Collect.</p>'
          : '<h2 style="color:#B3261E">Belum berhasil</h2><p>' + msg + '</p>') + '</div>').setTitle('ARsitu Collect – Konektor');
  }
  return out_({ ok: true, app: 'arsitu-connector', version: KONEKTOR_VERSION, project: p.getProperty('PROJECT_ID') || null, ready: !!p.getProperty('FOLDER_ID') });
}
function doPost(e) {
  var body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return out_({ ok: false, error: 'BAD_JSON' }); }
  try {
    var fn = API[body.a];
    if (!fn) return out_({ ok: false, error: 'UNKNOWN' });
    return out_(fn(body));
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err) });
  }
}
function lock_(fn) { var l = LockService.getScriptLock(); l.waitLock(25000); try { return fn(); } finally { l.releaseLock(); } }
function log_(email, a, d) { try { sheet_(SH_LOG, ['waktu', 'email', 'aksi', 'keterangan']).appendRow([new Date(), email || '(publik)', a, String(d || '').slice(0, 300)]); } catch (x) { /* ignore */ } }
function iso_(v) { return v instanceof Date ? v.toISOString() : (v === null || v === undefined ? '' : String(v)); }

// ------------------------------------------------------------------------------------------ access control
function hash_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)).slice(0, 32); }
function central_(payload) {
  if (!CENTRAL_URL) throw new Error('CENTRAL_URL_EMPTY');
  var r = UrlFetchApp.fetch(CENTRAL_URL, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify(payload), muteHttpExceptions: true, followRedirects: true });
  var j; try { j = JSON.parse(r.getContentText()); } catch (x) { throw new Error('CENTRAL_UNREACHABLE'); }
  return j;
}
// Ask the central server who the session belongs to (cached 10 minutes). Never sends any project data.
function cekAkses_(body) {
  var p = props_(), proj = p.getProperty('PROJECT_ID');
  if (!proj) throw new Error('NOT_BOUND');
  if (body.project && body.project !== proj) throw new Error('WRONG_PROJECT');
  var cache = CacheService.getScriptCache(), key = 'acc_' + hash_(String(body.session || '') + '|' + proj), hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  var j = central_({ a: 'access', project: proj, session: body.session || '' });
  if (!j.ok) throw new Error(j.error || 'ACCESS');
  cache.put(key, JSON.stringify(j), body.session ? 600 : 120);
  return j;
}
function need_(acc, list) { if (!acc.role || list.indexOf(acc.role) < 0) throw new Error('FORBIDDEN'); }

var API = {
  ping: function (b) { var p = props_(); return { ok: true, app: 'arsitu-connector', version: KONEKTOR_VERSION, project: p.getProperty('PROJECT_ID') || null, ready: !!p.getProperty('FOLDER_ID'), sheet: ss_().getName(), central: !!CENTRAL_URL }; },
  // First connection by the project owner (the person who copied this spreadsheet)
  bind: function (b) {
    ensureOwnCopy_();
    var p = props_();
    if (!p.getProperty('FOLDER_ID')) siapkanKonektor();
    var cur = p.getProperty('PROJECT_ID');
    if (cur && cur !== b.project) throw new Error('ALREADY_BOUND');
    var j = central_({ a: 'access', project: b.project, session: b.session });
    if (!j.ok) throw new Error(j.error || 'ACCESS');
    if (j.role !== 'owner') throw new Error('FORBIDDEN');
    p.setProperty('PROJECT_ID', b.project); p.setProperty('OWNER', j.email);
    writeInfo_(); log_(j.email, 'hubungkan', b.project);
    return { ok: true, project: b.project, sheetUrl: ss_().getUrl(), folderUrl: 'https://drive.google.com/drive/folders/' + p.getProperty('FOLDER_ID') };
  },
  info: function (b) { var acc = cekAkses_(b); need_(acc, CAN.dataRead); var p = props_(), own = acc.role === 'owner'; return { ok: true, sheetUrl: own ? ss_().getUrl() : '', folderUrl: own ? 'https://drive.google.com/drive/folders/' + p.getProperty('FOLDER_ID') : '', scriptId: own ? ScriptApp.getScriptId() : '', version: KONEKTOR_VERSION }; },
  forms: function (b) { var acc = cekAkses_(b); need_(acc, CAN.formsRead); return { ok: true, forms: readForms_(acc.role === 'enumerator'), role: acc.role, limits: acc.limits }; },
  formGet: function (b) {
    var acc = cekAkses_(b), f = readForms_(false).filter(function (x) { return x.id === b.id; })[0];
    if (!f) throw new Error('NOT_FOUND');
    if (!acc.role) { if (!(acc.publicFill && f.publik && f.status === 'aktif')) throw new Error('FORBIDDEN'); }
    return { ok: true, form: f, project: { name: acc.name, id: acc.project } };
  },
  formSave: function (b) { var acc = cekAkses_(b); need_(acc, CAN.formsWrite); return lock_(function () { return saveForm_(b.form, acc); }); },
  formDelete: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.formsWrite);
    return lock_(function () {
      var sh = sheet_(SH_FORMS, FORM_COLS), f = findRow_(sh, b.id); if (!f) throw new Error('NOT_FOUND');
      sh.getRange(f, 3).setValue('arsip'); log_(acc.email, 'arsip formulir', b.id); return { ok: true };
    });
  },
  submit: function (b) { var acc = cekAkses_(b); return lock_(function () { return submit_(b, acc); }); },
  responses: function (b) {
    var acc = cekAkses_(b);
    if (acc.role === 'enumerator') return { ok: true, rows: readResponses_(b.formId, acc.email, b.offset, b.limit).rows, own: true };
    need_(acc, CAN.dataRead);
    var r = readResponses_(b.formId, null, b.offset, b.limit); r.ok = true; return r;
  },
  responseUpdate: function (b) { var acc = cekAkses_(b); need_(acc, CAN.dataWrite); return lock_(function () { return updateResponse_(b, acc); }); },
  responseDelete: function (b) { var acc = cekAkses_(b); need_(acc, CAN.dataWrite); return lock_(function () { return deleteResponses_(b, acc); }); },
  summary: function (b) { var acc = cekAkses_(b); need_(acc, CAN.formsRead); return { ok: true, forms: summary_(acc) }; },
  tasks: function (b) { var acc = cekAkses_(b); need_(acc, CAN.tasksRead); return { ok: true, tasks: readTasks_() }; },
  taskSave: function (b) { var acc = cekAkses_(b); return lock_(function () { return saveTask_(b.task, acc); }); },
  taskDelete: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.tasksWrite);
    return lock_(function () { var sh = sheet_(SH_TASKS, TASK_COLS), r = findRow_(sh, b.id); if (r) sh.deleteRow(r); log_(acc.email, 'hapus tugas', b.id); return { ok: true }; });
  },
  taskOrder: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.tasksWrite);
    return lock_(function () {
      var sh = sheet_(SH_TASKS, TASK_COLS);
      (b.items || []).forEach(function (it) { var r = findRow_(sh, it.id); if (r) { sh.getRange(r, 4).setValue(String(it.status || 'todo')); sh.getRange(r, 11).setValue(Number(it.order) || 0); } });
      return { ok: true };
    });
  }
};

// ------------------------------------------------------------------------------------------ helpers
function findRow_(sh, id, col) {
  if (!id || sh.getLastRow() < 2) return 0;
  var f = sh.getRange(2, col || 1, sh.getLastRow() - 1, 1).createTextFinder(String(id)).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}
function readForms_(activeOnly) {
  var sh = sheet_(SH_FORMS, FORM_COLS), last = sh.getLastRow(), list = [];
  if (last < 2) return list;
  sh.getRange(2, 1, last - 1, FORM_COLS.length).getValues().forEach(function (r) {
    if (!r[0] || r[2] === 'arsip') return;
    if (activeOnly && r[2] !== 'aktif') return;
    var def = {}; try { def = JSON.parse(r[5] || '{}'); } catch (x) { def = {}; }
    def.id = String(r[0]); def.judul = String(r[1]); def.status = String(r[2]); def.versi = Number(r[3]) || 1; def.publik = String(r[4]) === 'ya';
    def.dibuat = iso_(r[6]); def.diubah = iso_(r[7]);
    list.push(def);
  });
  return list;
}
function uid_(p) { return p + Utilities.getUuid().replace(/-/g, '').slice(0, 10); }
function saveForm_(form, acc) {
  if (!form || !form.judul) throw new Error('FORM_INVALID');
  var sh = sheet_(SH_FORMS, FORM_COLS), row = form.id ? findRow_(sh, form.id) : 0, now = new Date();
  if (!row) {
    var n = readForms_(false).length;
    if (acc.limits && n >= acc.limits.forms) throw new Error('LIMIT_FORMS');
    form.id = uid_('f');
  }
  var ids = {}; (form.pertanyaan || []).forEach(function (q) { if (!/^[a-z][a-z0-9_]{0,59}$/.test(q.id)) throw new Error('QID_INVALID:' + q.id); if (ids[q.id]) throw new Error('QID_DUP:' + q.id); ids[q.id] = 1; });
  var def = JSON.parse(JSON.stringify(form)); ['id', 'judul', 'status', 'versi', 'publik', 'dibuat', 'diubah'].forEach(function (k) { delete def[k]; });
  var json = JSON.stringify(def);
  if (json.length > 49000) throw new Error('FORM_TOO_LARGE');
  var versi = row ? (Number(sh.getRange(row, 4).getValue()) || 1) + 1 : 1;
  var vals = [form.id, String(form.judul).slice(0, 200), ['draft', 'aktif', 'ditutup'].indexOf(form.status) >= 0 ? form.status : 'draft', versi, form.publik ? 'ya' : 'tidak', json, row ? sh.getRange(row, 7).getValue() : now, now, acc.email];
  if (row) sh.getRange(row, 1, 1, FORM_COLS.length).setValues([vals]); else sh.appendRow(vals);
  ensureDataSheet_(form);
  log_(acc.email, row ? 'ubah formulir' : 'buat formulir', form.id + ' ' + form.judul);
  var saved = readForms_(false).filter(function (x) { return x.id === form.id; })[0];
  return { ok: true, form: saved };
}
// one column per question (matrix rows get their own columns); new questions are appended as new columns
function columnsFor_(form) {
  var cols = [];
  (form.pertanyaan || []).forEach(function (q) {
    if (q.tipe === 'halaman' || q.tipe === 'catatan') return;
    if (q.tipe === 'matriks') { (q.baris || []).forEach(function (b) { cols.push(q.id + '__' + b.v); }); return; }
    cols.push(q.id);
    if (q.lainnya) cols.push(q.id + '_lain');
  });
  return cols;
}
function ensureDataSheet_(form) {
  var sh = sheet_('data_' + form.id, META_COLS.concat(columnsFor_(form)));
  var head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String);
  var add = META_COLS.concat(columnsFor_(form)).filter(function (c) { return head.indexOf(c) < 0; });
  if (add.length) sh.getRange(1, head.length + 1, 1, add.length).setValues([add]).setFontWeight('bold').setBackground('#E6F3F2');
  try { sh.setName('data_' + form.id); } catch (x) { /* exists */ }
  return sh;
}
function folder_() { var id = props_().getProperty('FOLDER_ID'); return id ? DriveApp.getFolderById(id) : null; }
// data: URLs (photos, signatures) become files in the project folder; the cell keeps the Drive link
function saveFile_(dataUrl, name) {
  var m = /^data:([a-z]+\/[a-z0-9.+-]+);base64,(.+)$/i.exec(String(dataUrl || ''));
  if (!m) return dataUrl;
  var f = folder_(); if (!f) return '';
  var ext = /png/.test(m[1]) ? '.png' : /jpe?g/.test(m[1]) ? '.jpg' : '';
  var file = f.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], name + ext));
  return file.getUrl();
}
function cell_(q, v) {
  if (v === undefined || v === null) return '';
  if (Array.isArray(v)) return v.join(' ');
  if (typeof v === 'object') return JSON.stringify(v);
  return v;
}
function submit_(b, acc) {
  var items = Array.isArray(b.items) ? b.items.slice(0, 200) : [], forms = {}, res = [], isMember = acc.role && CAN.submit.indexOf(acc.role) >= 0;
  readForms_(false).forEach(function (f) { forms[f.id] = f; });
  if (!isMember) {
    var cache = CacheService.getScriptCache(), n = Number(cache.get('pub_rate') || 0);
    if (n > 600) throw new Error('RATE_LIMIT');
    cache.put('pub_rate', String(n + items.length), 600);
  }
  items.forEach(function (it) {
    try {
      var f = forms[it.formId];
      if (!f) throw new Error('FORM_NOT_FOUND');
      if (!isMember && !(acc.publicFill && f.publik && f.status === 'aktif')) throw new Error('FORBIDDEN');
      if (f.status === 'ditutup' && !isMember) throw new Error('FORM_CLOSED');
      var uuid = String(it.uuid || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
      if (!uuid) throw new Error('UUID');
      var sh = ensureDataSheet_(f);
      if (findRow_(sh, uuid)) { res.push({ uuid: uuid, ok: true, duplicate: true }); return; }
      var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), d = it.data || {}, meta = it.meta || {}, row = [];
      var qs = {}; (f.pertanyaan || []).forEach(function (q) { qs[q.id] = q; });
      head.forEach(function (c) {
        if (c === '_uuid') return row.push(uuid);
        if (c === '_dikirim') return row.push(new Date());
        if (c === '_mulai') return row.push(String(meta.started || ''));
        if (c === '_selesai') return row.push(String(meta.finished || ''));
        if (c === '_enumerator') return row.push(isMember ? acc.email : '');
        if (c === '_status') return row.push(String(meta.status || 'lengkap'));
        if (c === '_perangkat') return row.push(String(meta.device || '').slice(0, 120));
        if (c === '_versi_form') return row.push(f.versi);
        var mx = c.indexOf('__'), q = qs[c];
        if (mx > 0 && qs[c.slice(0, mx)] && qs[c.slice(0, mx)].tipe === 'matriks') { var o = d[c.slice(0, mx)] || {}; return row.push(o[c.slice(mx + 2)] === undefined ? '' : o[c.slice(mx + 2)]); }
        var v = d[c];
        if (q && (q.tipe === 'foto' || q.tipe === 'tandatangan') && v) v = saveFile_(v, f.id + '_' + c + '_' + uuid);
        row.push(cell_(q, v));
      });
      sh.appendRow(row);
      res.push({ uuid: uuid, ok: true });
    } catch (err) { res.push({ uuid: it && it.uuid, ok: false, error: String(err && err.message || err) }); }
  });
  var okN = res.filter(function (r) { return r.ok && !r.duplicate; }).length;
  if (okN) log_(acc.email, 'kirim jawaban', okN + ' respons');
  return { ok: true, results: res };
}
function readResponses_(formId, onlyEmail, offset, limit) {
  var sh = ss_().getSheetByName('data_' + formId);
  if (!sh || sh.getLastRow() < 2) return { rows: [], total: 0, columns: sh ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String) : [] };
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), total = sh.getLastRow() - 1;
  offset = Math.max(0, Number(offset) || 0); limit = Math.min(20000, Number(limit) || 20000);
  var n = Math.max(0, Math.min(limit, total - offset)), rows = [];
  if (n > 0) sh.getRange(2 + offset, 1, n, head.length).getValues().forEach(function (r) {
    var o = {}; head.forEach(function (c, i) { o[c] = r[i] instanceof Date ? r[i].toISOString() : r[i]; });
    if (onlyEmail && String(o._enumerator).toLowerCase() !== onlyEmail) return;
    rows.push(o);
  });
  return { rows: rows, total: total, columns: head, offset: offset };
}
function updateResponse_(b, acc) {
  var sh = ss_().getSheetByName('data_' + b.formId); if (!sh) throw new Error('NOT_FOUND');
  var r = findRow_(sh, b.uuid); if (!r) throw new Error('NOT_FOUND');
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), cur = sh.getRange(r, 1, 1, head.length).getValues()[0];
  Object.keys(b.values || {}).forEach(function (k) { var i = head.indexOf(k); if (i >= 0 && k.charAt(0) !== '_') cur[i] = cell_(null, b.values[k]); });
  if (b.status) cur[head.indexOf('_status')] = String(b.status).slice(0, 30);
  sh.getRange(r, 1, 1, head.length).setValues([cur]);
  log_(acc.email, 'ubah jawaban', b.formId + ' ' + b.uuid);
  return { ok: true };
}
function deleteResponses_(b, acc) {
  var sh = ss_().getSheetByName('data_' + b.formId); if (!sh) throw new Error('NOT_FOUND');
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), tr = sheet_(SH_TRASH, ['waktu_hapus', 'dihapus_oleh', 'id_formulir', 'uuid', 'data_json']), n = 0;
  (b.uuids || []).slice(0, 500).forEach(function (u) {
    var r = findRow_(sh, u); if (!r) return;
    var v = sh.getRange(r, 1, 1, head.length).getValues()[0], o = {}; head.forEach(function (c, i) { o[c] = v[i]; });
    tr.appendRow([new Date(), acc.email, b.formId, u, JSON.stringify(o).slice(0, 49000)]); sh.deleteRow(r); n++;
  });
  log_(acc.email, 'hapus jawaban', b.formId + ' ' + n);
  return { ok: true, deleted: n };
}
function summary_(acc) {
  return readForms_(acc.role === 'enumerator').map(function (f) {
    var sh = ss_().getSheetByName('data_' + f.id), n = sh ? Math.max(0, sh.getLastRow() - 1) : 0, mine = 0, last = '';
    if (sh && n) {
      var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String), ie = head.indexOf('_enumerator'), id = head.indexOf('_dikirim');
      if (acc.role === 'enumerator' && ie >= 0) mine = sh.getRange(2, ie + 1, n, 1).getValues().filter(function (r) { return String(r[0]).toLowerCase() === acc.email; }).length;
      if (id >= 0) last = iso_(sh.getRange(sh.getLastRow(), id + 1).getValue());
    }
    return { id: f.id, judul: f.judul, status: f.status, publik: f.publik, versi: f.versi, total: acc.role === 'enumerator' ? mine : n, last: last };
  });
}
function readTasks_() {
  var sh = sheet_(SH_TASKS, TASK_COLS), last = sh.getLastRow(), list = [];
  if (last < 2) return list;
  sh.getRange(2, 1, last - 1, TASK_COLS.length).getValues().forEach(function (r) {
    if (!r[0]) return;
    list.push({ id: String(r[0]), title: String(r[1]), description: String(r[2]), status: String(r[3] || 'todo'), pic: String(r[4]), due: iso_(r[5]).slice(0, 10),
      priority: String(r[6] || 'sedang'), target: Number(r[7]) || 0, done: Number(r[8]) || 0, formId: String(r[9] || ''), order: Number(r[10]) || 0,
      created: iso_(r[11]), updated: iso_(r[12]), updatedBy: String(r[13] || '') });
  });
  return list;
}
function saveTask_(t, acc) {
  if (!t) throw new Error('TASK_INVALID');
  var sh = sheet_(SH_TASKS, TASK_COLS), row = t.id ? findRow_(sh, t.id) : 0, now = new Date();
  var manage = CAN.tasksWrite.indexOf(acc.role) >= 0;
  if (manage && !String(t.title || '').trim()) throw new Error('TASK_INVALID');
  if (!manage) {
    // enumerators may only update the status and progress of their own tasks
    if (acc.role !== 'enumerator' || !row) throw new Error('FORBIDDEN');
    var cur = sh.getRange(row, 1, 1, TASK_COLS.length).getValues()[0];
    if (String(cur[4]).toLowerCase() !== acc.email) throw new Error('FORBIDDEN');
    if (t.status) sh.getRange(row, 4).setValue(['todo', 'doing', 'review', 'done'].indexOf(t.status) >= 0 ? t.status : cur[3]);
    if (t.done !== undefined) sh.getRange(row, 9).setValue(Number(t.done) || 0);
    sh.getRange(row, 13, 1, 2).setValues([[now, acc.email]]);
    return { ok: true, task: readTasks_().filter(function (x) { return x.id === t.id; })[0] };
  }
  var id = row ? t.id : uid_('t');
  var vals = [id, String(t.title).slice(0, 200), String(t.description || '').slice(0, 2000), ['todo', 'doing', 'review', 'done'].indexOf(t.status) >= 0 ? t.status : 'todo',
    String(t.pic || '').toLowerCase().slice(0, 120), t.due ? String(t.due).slice(0, 10) : '', ['rendah', 'sedang', 'tinggi'].indexOf(t.priority) >= 0 ? t.priority : 'sedang',
    Number(t.target) || 0, Number(t.done) || 0, String(t.formId || ''), Number(t.order) || 0, row ? sh.getRange(row, 12).getValue() : now, now, acc.email];
  if (row) sh.getRange(row, 1, 1, TASK_COLS.length).setValues([vals]); else sh.appendRow(vals);
  log_(acc.email, row ? 'ubah tugas' : 'buat tugas', vals[1]);
  return { ok: true, task: readTasks_().filter(function (x) { return x.id === id; })[0] };
}
