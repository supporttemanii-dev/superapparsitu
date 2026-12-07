/**
 * ARsitu Meta: Konektor Data (Data Connector) untuk systematic review dan meta-analisis.
 *
 * Skrip ini berjalan di Google Drive MILIK PEMILIK PROYEK REVIEW, terikat pada satu spreadsheet. Referensi, keputusan
 * skrining setiap reviewer, berkas full-text, ekstraksi data, penilaian risiko bias, dan pengaturan review disimpan
 * di spreadsheet dan folder Drive ini. Server pusat ARsitu tidak pernah menerima data tersebut: server pusat hanya
 * ditanya "siapa pengguna sesi ini dan apa perannya di proyek ini" (lihat fungsi cekAkses_).
 *
 * This script runs in the REVIEW OWNER'S own Google Drive. References, each reviewer's screening votes, full texts,
 * extraction and risk-of-bias assessments are stored here. The ARsitu central server never receives them.
 *
 * Pemasangan: otomatis dari ARsitu Meta > proyek > Pengaturan > Pasang konektor. Cara manual:
 *   1. Buat Google Spreadsheet baru > Ekstensi > Apps Script. Tempel berkas ini sebagai Kode.gs.
 *   2. Isi CENTRAL_URL dengan URL server pusat ARsitu (sama dengan serverUrl di config.js website).
 *   3. Jalankan fungsi siapkanKonektor sekali (izinkan akses).
 *   4. Terapkan > Deployment baru > Aplikasi web. Jalankan sebagai: Saya. Akses: Siapa saja. Salin URL /exec.
 *   5. Tempel URL itu di ARsitu Meta > proyek > Pengaturan > Konektor Data, lalu tekan Hubungkan.
 *
 * Skrip yang sama juga dipakai oleh mode "proyek lokal" ARsitu Meta (di browser, satu pengguna, LOCAL_MODE = true).
 *
 * Copyright (c) 2026 Anom Harjana & Rita Primayuni. ARsitu.
 */

// URL server pusat ARsitu (diisi otomatis oleh pemasang; pemilik proyek tidak perlu mengubahnya)
var CENTRAL_URL = '';
// Mode lokal (browser): tanpa server pusat, satu pengguna dengan peran pemilik. Jangan diubah di Apps Script.
var LOCAL_MODE = false;
var LOCAL_LIMITS = { premium: false, records: 300, projects: 1, members: 1 };

var KONEKTOR_VERSION = '1.0.0';
var APP_ID = 'arsitu-meta-connector';
var SH_INFO = '_info', SH_REF = 'referensi', SH_VOTE = 'skrining', SH_IMP = 'impor', SH_EXT = 'ekstraksi', SH_ROB = 'risiko_bias', SH_SET = 'pengaturan', SH_LOG = 'log';
var REF_COLS = ['id', 'id_impor', 'judul', 'abstrak', 'penulis', 'tahun', 'jurnal', 'volume', 'isu', 'halaman', 'doi', 'pmid', 'url', 'kata_kunci', 'jenis', 'bahasa',
  'tahap', 'keputusan_ta', 'keputusan_ft', 'alasan', 'duplikat_dari', 'berkas_id', 'berkas_nama', 'label', 'catatan', 'dibuat', 'diubah', 'diubah_oleh'];
var VOTE_COLS = ['id_ref', 'tahap', 'email', 'keputusan', 'alasan', 'catatan', 'waktu'];
var IMP_COLS = ['id', 'waktu', 'sumber', 'berkas', 'jumlah', 'duplikat', 'oleh', 'query', 'tanggal_cari', 'catatan'];
var EXT_COLS = ['id_ref', 'email', 'data', 'status', 'waktu'];
var ROB_COLS = ['id_ref', 'alat', 'email', 'data', 'waktu'];
var SET_COLS = ['kunci', 'nilai', 'diubah', 'diubah_oleh'];
var R = {}; REF_COLS.forEach(function (c, i) { R[c] = i; });
// Text fields of a reference that an import or an edit may fill
var REF_TEXT = ['judul', 'abstrak', 'penulis', 'tahun', 'jurnal', 'volume', 'isu', 'halaman', 'doi', 'pmid', 'url', 'kata_kunci', 'jenis', 'bahasa', 'label', 'catatan'];
var STAGES = { ta: 1, ft: 1, included: 1, excluded_ta: 1, excluded_ft: 1, duplicate: 1 };
var DECISIONS = { include: 1, exclude: 1, maybe: 1 };
var SETTING_KEYS = { protocol: 1, screening: 1, extraction: 1, rob: 1, outcomes: 1, prisma: 1, grade: 1, checklist: 1, analyses: 1, highlight: 1, search: 1 };
var CONSENSUS = '_konsensus';
var CELL_MAX = 45000;
// owner = pemilik review, manager = reviewer utama (resolusi konflik, impor, pengaturan), reviewer, viewer = pengamat
var CAN = {
  read: ['owner', 'manager', 'reviewer', 'viewer'],
  lead: ['owner', 'manager'],
  vote: ['owner', 'manager', 'reviewer'],
  seeVotes: ['owner', 'manager', 'viewer']
};

// ------------------------------------------------------------------------------------------ menu & setup
function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('ARsitu Meta')
      .addItem('1. Siapkan konektor', 'siapkanKonektor')
      .addItem('Status konektor', 'statusKonektor')
      .addSeparator()
      .addItem('Putuskan dari proyek ARsitu', 'putuskanProyek')
      .addToUi();
  } catch (x) { /* no UI */ }
}
function props_() { return PropertiesService.getScriptProperties(); }
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(name, header) {
  var ss = ss_(), sh = ss.getSheetByName(name) || ss.insertSheet(name);
  if (header && sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, header.length).setValues([header]);
    try { sh.setFrozenRows(1); sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#E6F3F2'); } catch (x) { /* optional */ }
  }
  return sh;
}
function ensureOwnCopy_() {
  var p = props_(), id = ss_().getId(), was = p.getProperty('SS_ID');
  if (was && was !== id) { ['PROJECT_ID', 'OWNER', 'FOLDER_ID'].forEach(function (k) { p.deleteProperty(k); }); }
  p.setProperty('SS_ID', id);
}
function siapkanKonektor() {
  ensureOwnCopy_();
  var ss = ss_(), p = props_();
  sheet_(SH_INFO, ['kunci', 'nilai']);
  sheet_(SH_REF, REF_COLS); sheet_(SH_VOTE, VOTE_COLS); sheet_(SH_IMP, IMP_COLS);
  sheet_(SH_EXT, EXT_COLS); sheet_(SH_ROB, ROB_COLS); sheet_(SH_SET, SET_COLS);
  sheet_(SH_LOG, ['waktu', 'email', 'aksi', 'keterangan']);
  if (!p.getProperty('FOLDER_ID')) {
    var name = 'ARsitu Meta, berkas full-text (' + ss.getName() + ')', folder;
    try { var parent = DriveApp.getFileById(ss.getId()).getParents(); folder = parent.hasNext() ? parent.next().createFolder(name) : DriveApp.createFolder(name); }
    catch (x) { folder = DriveApp.createFolder(name); }
    p.setProperty('FOLDER_ID', folder.getId());
  }
  writeInfo_();
  if (!LOCAL_MODE) {
    var msg = 'Konektor ARsitu Meta siap. Terbitkan sebagai aplikasi web (Jalankan sebagai: Saya, Akses: Siapa saja) bila belum.';
    try { SpreadsheetApp.getUi().alert('ARsitu Meta', msg, SpreadsheetApp.getUi().ButtonSet.OK); } catch (x) { Logger.log(msg); }
  }
  return 'OK';
}
function writeInfo_() {
  var sh = sheet_(SH_INFO, ['kunci', 'nilai']), p = props_(), url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (x) { /* local */ }
  var rows = [['aplikasi', 'ARsitu Meta, Konektor Data ' + KONEKTOR_VERSION], ['proyek_arsitu', p.getProperty('PROJECT_ID') || '(belum terhubung)'],
    ['pemilik', p.getProperty('OWNER') || ''], ['folder_berkas', p.getProperty('FOLDER_ID') ? 'https://drive.google.com/drive/folders/' + p.getProperty('FOLDER_ID') : ''],
    ['url_aplikasi_web', url || '(belum diterbitkan)'], ['server_pusat', CENTRAL_URL || '(kosong)'],
    ['catatan', 'Jangan mengubah nama lembar atau baris judul. Ubah data lewat aplikasi ARsitu Meta agar jejak audit tetap lengkap.']];
  if (sh.getLastRow() > 0) sh.getRange(1, 1, Math.max(sh.getLastRow(), rows.length + 1), 2).clearContent();
  sh.getRange(1, 1, 1, 2).setValues([['kunci', 'nilai']]);
  sh.getRange(2, 1, rows.length, 2).setValues(rows);
}
function statusKonektor() {
  var p = props_(), s = 'Proyek: ' + (p.getProperty('PROJECT_ID') || '(belum terhubung)') + '\nPemilik: ' + (p.getProperty('OWNER') || '-') +
    '\nServer pusat: ' + (CENTRAL_URL || '(kosong)') + '\nVersi: ' + KONEKTOR_VERSION;
  try { SpreadsheetApp.getUi().alert('Status konektor ARsitu Meta', s, SpreadsheetApp.getUi().ButtonSet.OK); } catch (x) { Logger.log(s); }
}
function putuskanProyek() {
  var ui = SpreadsheetApp.getUi();
  if (ui.alert('Putuskan dari proyek?', 'Data di spreadsheet ini tetap aman. ARsitu Meta tidak bisa lagi membaca/menulis ke sini sampai dihubungkan ulang.', ui.ButtonSet.OK_CANCEL) !== ui.Button.OK) return;
  props_().deleteProperty('PROJECT_ID'); props_().deleteProperty('OWNER'); writeInfo_();
}

// ------------------------------------------------------------------------------------------ routing
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet(e) {
  var p = props_();
  if (e && e.parameter && e.parameter.setup) {
    var ok = true, msg = '';
    try { siapkanKonektor(); } catch (x) { ok = false; msg = String(x && x.message || x); }
    return HtmlService.createHtmlOutput('<div style="font-family:Arial,sans-serif;max-width:460px;margin:60px auto;text-align:center;color:#0B2A2C">' +
      '<div style="font-size:26px;margin-bottom:8px"><b style="color:#0E8C86">AR</b><span style="font-weight:300">situ</span> Meta</div>' +
      (ok ? '<h2 style="color:#0E8C86">Konektor Data siap</h2><p>Tutup tab ini dan kembali ke ARsitu Meta. Aplikasi akan menyelesaikan sisanya secara otomatis.</p><p style="color:#557072;font-size:13px">Connector ready. Close this tab and return to ARsitu Meta.</p>'
          : '<h2 style="color:#B3261E">Belum berhasil</h2><p>' + msg + '</p>') + '</div>').setTitle('ARsitu Meta, Konektor');
  }
  return out_({ ok: true, app: APP_ID, version: KONEKTOR_VERSION, project: p.getProperty('PROJECT_ID') || null, ready: !!p.getProperty('FOLDER_ID') });
}
function doPost(e) {
  var body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return out_({ ok: false, error: 'BAD_JSON' }); }
  return out_(handle_(body));
}
// One request. Also called directly by the local (in-browser) mode.
function handle_(body) {
  try {
    var fn = API[body.a];
    if (!fn) return { ok: false, error: 'UNKNOWN' };
    return fn(body);
  } catch (err) {
    return { ok: false, error: String(err && err.message || err) };
  }
}
function lock_(fn) { var l = LockService.getScriptLock(); l.waitLock(25000); try { return fn(); } finally { l.releaseLock(); } }
function log_(email, a, d) { try { sheet_(SH_LOG, ['waktu', 'email', 'aksi', 'keterangan']).appendRow([new Date(), email || '-', a, String(d || '').slice(0, 300)]); } catch (x) { /* ignore */ } }
function iso_(v) { return v instanceof Date ? v.toISOString() : (v === null || v === undefined ? '' : String(v)); }
function now_() { return new Date(); }
function uid_(p) { return p + Utilities.getUuid().replace(/-/g, '').slice(0, 10); }
function str_(v, max) { return String(v === null || v === undefined ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, max || 5000); }
// Google Sheets turns text like "=..." or "+..." into formulas; keep imported text as text
function safe_(v, max) { var s = str_(v, max); return /^[=+\-@]/.test(s) ? "'" + s : s; }
function unsafe_(v) { var s = iso_(v); return s.charAt(0) === "'" ? s.slice(1) : s; }

// ------------------------------------------------------------------------------------------ access control
function hash_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s)).slice(0, 32); }
function central_(payload) {
  if (!CENTRAL_URL) throw new Error('CENTRAL_URL_EMPTY');
  var r = UrlFetchApp.fetch(CENTRAL_URL, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify(payload), muteHttpExceptions: true, followRedirects: true });
  var j; try { j = JSON.parse(r.getContentText()); } catch (x) { throw new Error('CENTRAL_UNREACHABLE'); }
  return j;
}
function cekAkses_(body) {
  if (LOCAL_MODE) return { ok: true, role: 'owner', email: 'anda@lokal', name: '', limits: LOCAL_LIMITS, module: 'meta' };
  var p = props_(), proj = p.getProperty('PROJECT_ID');
  if (!proj) throw new Error('NOT_BOUND');
  if (body.project && body.project !== proj) throw new Error('WRONG_PROJECT');
  if (!body.session) throw new Error('SESSION_MISSING');
  var cache = CacheService.getScriptCache(), key = 'acc_' + hash_(String(body.session) + '|' + proj), hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  var j = central_({ a: 'access', project: proj, session: body.session });
  if (!j.ok) throw new Error(j.error || 'ACCESS');
  if (j.module && j.module !== 'meta') throw new Error('WRONG_PROJECT');
  cache.put(key, JSON.stringify(j), 600);
  return j;
}
function need_(acc, list) { if (!acc.role || list.indexOf(acc.role) < 0) throw new Error('FORBIDDEN'); }
function isLead_(acc) { return CAN.lead.indexOf(acc.role) >= 0; }

// ------------------------------------------------------------------------------------------ table helpers
function rows_(name, cols) {
  var sh = sheet_(name, cols), n = sh.getLastRow() - 1;
  return { sh: sh, v: n > 0 ? sh.getRange(2, 1, n, cols.length).getValues() : [] };
}
function writeRow_(sh, idx, row) { sh.getRange(idx + 2, 1, 1, row.length).setValues([row]); }
function appendRows_(sh, rows) { if (!rows.length) return; sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows); }
function deleteRowsWhere_(sh, values, test) { for (var i = values.length - 1; i >= 0; i--) if (test(values[i])) sh.deleteRow(i + 2); }
function readSettings_() {
  var t = rows_(SH_SET, SET_COLS), parts = {}, out = {};
  t.v.forEach(function (r) { var k = String(r[0]), m = /^(.+)#(\d+)$/.exec(k), base = m ? m[1] : k, i = m ? Number(m[2]) : 1; (parts[base] = parts[base] || [])[i] = String(r[1]); });
  Object.keys(parts).forEach(function (k) { try { out[k] = JSON.parse(parts[k].join('')); } catch (x) { /* broken value is skipped */ } });
  return out;
}
function saveSetting_(key, value, email) {
  var t = rows_(SH_SET, SET_COLS), s = JSON.stringify(value === undefined ? null : value), chunks = [];
  for (var i = 0; i < s.length || i === 0; i += CELL_MAX) chunks.push(s.slice(i, i + CELL_MAX));
  deleteRowsWhere_(t.sh, t.v, function (r) { var k = String(r[0]); return k === key || k.indexOf(key + '#') === 0; });
  appendRows_(t.sh, chunks.map(function (c, j) { return [j ? key + '#' + (j + 1) : key, c, now_(), email]; }));
}
function screeningRule_(settings) {
  var sc = settings.screening || {};
  return { ta: Math.max(1, Math.min(3, Number(sc.reviewersTA || sc.reviewers) || 2)), ft: Math.max(1, Math.min(3, Number(sc.reviewersFT || sc.reviewers) || 2)) };
}

// ------------------------------------------------------------------------------------------ screening logic
// Votes of one reference at one stage -> agreement. Title/abstract: "maybe" counts as include (moves on to full text).
// Full text: include/exclude only; two excludes with different reasons are a conflict (PRISMA needs one reason).
function decide_(votes, stage, required) {
  var list = votes.filter(function (v) { return v.stage === stage; });
  if (list.length < required) return { done: false, conflict: false, n: list.length };
  var norm = list.map(function (v) { return stage === 'ta' && v.decision === 'maybe' ? 'include' : v.decision; });
  var same = norm.every(function (d) { return d === norm[0]; });
  if (!same || (stage === 'ft' && norm[0] === 'maybe')) return { done: false, conflict: true, n: list.length };
  if (stage === 'ft' && norm[0] === 'exclude') {
    var reasons = list.map(function (v) { return String(v.reason || '').trim().toLowerCase(); });
    if (!reasons.every(function (r) { return r === reasons[0]; })) return { done: false, conflict: true, n: list.length };
    return { done: true, decision: 'exclude', reason: list[0].reason, n: list.length };
  }
  return { done: true, decision: norm[0], reason: '', n: list.length };
}
function applyDecision_(row, stage, decision, reason) {
  if (stage === 'ta') {
    row[R.keputusan_ta] = decision;
    row[R.tahap] = decision === 'exclude' ? 'excluded_ta' : 'ft';
    if (decision === 'exclude') row[R.alasan] = reason || '';
  } else {
    row[R.keputusan_ft] = decision;
    row[R.tahap] = decision === 'exclude' ? 'excluded_ft' : 'included';
    row[R.alasan] = decision === 'exclude' ? (reason || '') : '';
  }
}
function voteMap_() {
  var t = rows_(SH_VOTE, VOTE_COLS), map = {};
  t.v.forEach(function (r, i) { (map[r[0]] = map[r[0]] || []).push({ i: i, stage: String(r[1]), email: String(r[2]).toLowerCase(), decision: String(r[3]), reason: unsafe_(r[4]), note: unsafe_(r[5]), at: iso_(r[6]) }); });
  return { t: t, map: map };
}
function refOut_(r, votes, acc, rule) {
  var o = {}; REF_COLS.forEach(function (c, i) { o[c] = c === 'dibuat' || c === 'diubah' ? iso_(r[i]) : unsafe_(r[i]); });
  var me = String(acc.email || '').toLowerCase(), seeAll = CAN.seeVotes.indexOf(acc.role) >= 0;
  o.votes = {};
  ['ta', 'ft'].forEach(function (st) {
    var list = (votes || []).filter(function (v) { return v.stage === st; }), mine = list.filter(function (v) { return v.email === me; })[0];
    var d = decide_(list, st, rule[st]);
    var x = { n: list.length, need: rule[st], conflict: d.conflict && ((st === 'ta' && o.tahap === 'ta') || (st === 'ft' && o.tahap === 'ft')), mine: mine ? { decision: mine.decision, reason: mine.reason, note: mine.note, at: mine.at } : null };
    if (seeAll) x.all = list.map(function (v) { return { email: v.email, decision: v.decision, reason: v.reason, note: v.note, at: v.at }; });
    o.votes[st] = x;
  });
  return o;
}

// ------------------------------------------------------------------------------------------ API
var API = {
  ping: function () { var p = props_(); return { ok: true, app: APP_ID, version: KONEKTOR_VERSION, project: p.getProperty('PROJECT_ID') || null, ready: !!p.getProperty('FOLDER_ID'), central: !!CENTRAL_URL }; },

  bind: function (b) {
    if (LOCAL_MODE) { if (!props_().getProperty('FOLDER_ID')) siapkanKonektor(); return { ok: true, project: 'local' }; }
    ensureOwnCopy_();
    var p = props_();
    if (!p.getProperty('FOLDER_ID')) siapkanKonektor();
    var cur = p.getProperty('PROJECT_ID');
    if (cur && cur !== b.project) throw new Error('ALREADY_BOUND');
    var j = central_({ a: 'access', project: b.project, session: b.session });
    if (!j.ok) throw new Error(j.error || 'ACCESS');
    if (j.module && j.module !== 'meta') throw new Error('WRONG_PROJECT');
    if (j.role !== 'owner') throw new Error('FORBIDDEN');
    p.setProperty('PROJECT_ID', b.project); p.setProperty('OWNER', j.email);
    writeInfo_(); log_(j.email, 'hubungkan', b.project);
    return { ok: true, project: b.project, sheetUrl: ss_().getUrl(), folderUrl: 'https://drive.google.com/drive/folders/' + p.getProperty('FOLDER_ID') };
  },

  info: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.read);
    var p = props_(), own = acc.role === 'owner' && !LOCAL_MODE, sid = '';
    try { sid = own ? ScriptApp.getScriptId() : ''; } catch (x) { /* local */ }
    return { ok: true, sheetUrl: own ? ss_().getUrl() : '', folderUrl: own ? 'https://drive.google.com/drive/folders/' + p.getProperty('FOLDER_ID') : '', scriptId: sid, version: KONEKTOR_VERSION };
  },

  // Everything the app needs to open a review: who am I, settings, imports, counts
  state: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.read);
    var imps = rows_(SH_IMP, IMP_COLS).v.map(function (r) { return { id: r[0], at: iso_(r[1]), source: unsafe_(r[2]), file: unsafe_(r[3]), count: Number(r[4]) || 0, duplicates: Number(r[5]) || 0, by: r[6], query: unsafe_(r[7]), searchDate: unsafe_(r[8]), note: unsafe_(r[9]) }; });
    var refs = rows_(SH_REF, REF_COLS).v, counts = {};
    refs.forEach(function (r) { var k = String(r[R.tahap] || 'ta'); counts[k] = (counts[k] || 0) + 1; });
    return { ok: true, role: acc.role, email: acc.email, name: acc.name || '', limits: acc.limits, settings: readSettings_(), imports: imps, counts: counts, total: refs.length, version: KONEKTOR_VERSION, serverTime: iso_(now_()) };
  },

  settingsSave: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.lead);
    if (!SETTING_KEYS[b.key]) throw new Error('KEY');
    return lock_(function () { saveSetting_(b.key, b.value, acc.email); log_(acc.email, 'pengaturan', b.key); return { ok: true }; });
  },

  // References with each stage's vote summary. since: ISO time, only rows changed after it (incremental sync)
  refs: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.read);
    var t = rows_(SH_REF, REF_COLS), vm = voteMap_(), rule = screeningRule_(readSettings_()), since = b.since ? new Date(b.since).getTime() : 0;
    var list = t.v.filter(function (r) { return !since || (r[R.diubah] instanceof Date ? r[R.diubah].getTime() : new Date(r[R.diubah]).getTime()) > since; });
    var off = Math.max(0, Number(b.offset) || 0), lim = Math.min(2000, Number(b.limit) || 2000);
    return { ok: true, total: list.length, offset: off, refs: list.slice(off, off + lim).map(function (r) { return refOut_(r, vm.map[r[0]], acc, rule); }), serverTime: iso_(now_()) };
  },

  // Import a batch of references (chunks of up to 500 share one importId)
  import: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.lead);
    var recs = (b.records || []).slice(0, 500);
    return lock_(function () {
      var t = rows_(SH_REF, REF_COLS), lim = acc.limits && acc.limits.records ? Number(acc.limits.records) : 300;
      if (t.v.length + recs.length > lim) throw new Error('LIMIT_RECORDS');
      var it = rows_(SH_IMP, IMP_COLS), id = b.importId, idx = -1, now = now_();
      if (id) it.v.forEach(function (r, i) { if (r[0] === id) idx = i; });
      if (idx < 0) {
        id = uid_('i');
        appendRows_(it.sh, [[id, now, safe_(b.source, 120), safe_(b.file, 200), 0, 0, acc.email, safe_(b.query, CELL_MAX), safe_(b.searchDate, 40), safe_(b.note, 1000)]]);
        it = rows_(SH_IMP, IMP_COLS); idx = it.v.length - 1;
      }
      var ids = [], rows = recs.map(function (x) {
        var row = REF_COLS.map(function () { return ''; }), rid = uid_('r');
        REF_TEXT.forEach(function (c) { if (x[c] !== undefined) row[R[c]] = safe_(x[c], c === 'abstrak' ? 20000 : c === 'penulis' ? 3000 : 1000); });
        row[R.id] = rid; row[R.id_impor] = id; row[R.tahap] = 'ta'; row[R.dibuat] = now; row[R.diubah] = now; row[R.diubah_oleh] = acc.email;
        ids.push(rid); return row;
      });
      appendRows_(t.sh, rows);
      var ir = it.v[idx]; ir[4] = (Number(ir[4]) || 0) + rows.length; writeRow_(it.sh, idx, ir);
      log_(acc.email, 'impor', rows.length + ' referensi (' + id + ')');
      return { ok: true, importId: id, ids: ids, added: rows.length };
    });
  },

  // Remove a whole import batch (references and their votes)
  importDelete: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.lead);
    return lock_(function () {
      var t = rows_(SH_REF, REF_COLS), gone = {};
      t.v.forEach(function (r) { if (r[R.id_impor] === b.id) gone[r[0]] = 1; });
      deleteRowsWhere_(t.sh, t.v, function (r) { return gone[r[0]]; });
      var vt = rows_(SH_VOTE, VOTE_COLS); deleteRowsWhere_(vt.sh, vt.v, function (r) { return gone[r[0]]; });
      var it = rows_(SH_IMP, IMP_COLS); deleteRowsWhere_(it.sh, it.v, function (r) { return r[0] === b.id; });
      log_(acc.email, 'hapus impor', b.id + ' (' + Object.keys(gone).length + ')');
      return { ok: true, removed: Object.keys(gone).length };
    });
  },

  // Mark duplicates found by the app: [{ id, of }] (id becomes a duplicate of the reference "of"); undo: of = ''
  duplicates: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.lead);
    return lock_(function () {
      var t = rows_(SH_REF, REF_COLS), pos = {}, now = now_(), n = 0, byImp = {};
      t.v.forEach(function (r, i) { pos[r[0]] = i; });
      (b.pairs || []).forEach(function (pr) {
        var i = pos[pr.id]; if (i === undefined) return;
        var r = t.v[i];
        if (pr.of) { if (pos[pr.of] === undefined || pr.of === pr.id) return; r[R.tahap] = 'duplicate'; r[R.duplikat_dari] = pr.of; byImp[r[R.id_impor]] = (byImp[r[R.id_impor]] || 0) + 1; }
        else if (r[R.tahap] === 'duplicate') { r[R.tahap] = 'ta'; r[R.duplikat_dari] = ''; byImp[r[R.id_impor]] = (byImp[r[R.id_impor]] || 0) - 1; }
        else return;
        r[R.diubah] = now; r[R.diubah_oleh] = acc.email; writeRow_(t.sh, i, r); n++;
      });
      var it = rows_(SH_IMP, IMP_COLS);
      it.v.forEach(function (r, i) { if (byImp[r[0]]) { r[5] = Math.max(0, (Number(r[5]) || 0) + byImp[r[0]]); writeRow_(it.sh, i, r); } });
      if (n) log_(acc.email, 'duplikat', n + ' referensi');
      return { ok: true, changed: n };
    });
  },

  refUpdate: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.vote);
    return lock_(function () {
      var t = rows_(SH_REF, REF_COLS), i = -1;
      t.v.forEach(function (r, k) { if (r[0] === b.id) i = k; });
      if (i < 0) throw new Error('NOT_FOUND');
      var r = t.v[i], f = b.fields || {}, allowed = isLead_(acc) ? REF_TEXT : ['catatan', 'label'];
      allowed.forEach(function (c) { if (f[c] !== undefined) r[R[c]] = safe_(f[c], c === 'abstrak' ? 20000 : 3000); });
      r[R.diubah] = now_(); r[R.diubah_oleh] = acc.email; writeRow_(t.sh, i, r);
      return { ok: true, ref: refOut_(r, voteMap_().map[r[0]], acc, screeningRule_(readSettings_())) };
    });
  },

  // One reviewer's decision. stage: ta | ft; decision: include | exclude | maybe
  vote: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.vote);
    var stage = b.stage === 'ft' ? 'ft' : 'ta', decision = String(b.decision || '');
    if (!DECISIONS[decision]) throw new Error('DECISION');
    if (stage === 'ft' && decision === 'exclude' && !String(b.reason || '').trim()) throw new Error('REASON_REQUIRED');
    return lock_(function () {
      var t = rows_(SH_REF, REF_COLS), i = -1;
      t.v.forEach(function (r, k) { if (r[0] === b.id) i = k; });
      if (i < 0) throw new Error('NOT_FOUND');
      var r = t.v[i];
      if (String(r[R.tahap]) !== stage) throw new Error('STAGE_CLOSED');
      var vm = voteMap_(), mine = (vm.map[b.id] || []).filter(function (v) { return v.stage === stage && v.email === String(acc.email).toLowerCase(); })[0];
      var row = [b.id, stage, String(acc.email).toLowerCase(), decision, safe_(b.reason, 300), safe_(b.note, 2000), now_()];
      if (mine) writeRow_(vm.t.sh, mine.i, row); else appendRows_(vm.t.sh, [row]);
      var votes = voteMap_().map[b.id] || [], rule = screeningRule_(readSettings_()), d = decide_(votes, stage, rule[stage]);
      if (d.done) applyDecision_(r, stage, d.decision, d.reason);
      r[R.diubah] = now_(); r[R.diubah_oleh] = acc.email; writeRow_(t.sh, i, r);
      return { ok: true, ref: refOut_(r, votes, acc, rule), decided: !!d.done };
    });
  },

  // A lead reviewer settles a conflict (or decides alone)
  resolve: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.lead);
    var stage = b.stage === 'ft' ? 'ft' : 'ta', decision = String(b.decision || '');
    if (decision !== 'include' && decision !== 'exclude') throw new Error('DECISION');
    if (stage === 'ft' && decision === 'exclude' && !String(b.reason || '').trim()) throw new Error('REASON_REQUIRED');
    return lock_(function () {
      var t = rows_(SH_REF, REF_COLS), i = -1;
      t.v.forEach(function (r, k) { if (r[0] === b.id) i = k; });
      if (i < 0) throw new Error('NOT_FOUND');
      var r = t.v[i];
      if (String(r[R.tahap]) !== stage) throw new Error('STAGE_CLOSED');
      applyDecision_(r, stage, decision, safe_(b.reason, 300));
      r[R.diubah] = now_(); r[R.diubah_oleh] = acc.email; writeRow_(t.sh, i, r);
      log_(acc.email, 'resolusi ' + stage, b.id + ' ' + decision);
      return { ok: true, ref: refOut_(r, voteMap_().map[b.id], acc, screeningRule_(readSettings_())) };
    });
  },

  // Send references back to a stage (undo a decision). to: ta | ft
  move: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.lead);
    var to = b.to === 'ft' ? 'ft' : 'ta';
    return lock_(function () {
      var t = rows_(SH_REF, REF_COLS), set = {}, out = [], now = now_();
      (b.ids || [b.id]).forEach(function (x) { set[x] = 1; });
      var vt = rows_(SH_VOTE, VOTE_COLS);
      if (b.clearVotes) deleteRowsWhere_(vt.sh, vt.v, function (v) { return set[v[0]] && (to === 'ta' || String(v[1]) === 'ft'); });
      t.v.forEach(function (r, i) {
        if (!set[r[0]]) return;
        r[R.tahap] = to; r[R.keputusan_ft] = ''; r[R.alasan] = ''; if (to === 'ta') { r[R.keputusan_ta] = ''; } else { r[R.keputusan_ta] = 'include'; }
        if (r[R.duplikat_dari]) r[R.duplikat_dari] = '';
        r[R.diubah] = now; r[R.diubah_oleh] = acc.email; writeRow_(t.sh, i, r); out.push(r[0]);
      });
      log_(acc.email, 'pindah ke ' + to, out.length + ' referensi');
      return { ok: true, moved: out.length };
    });
  },

  // Full text (PDF and others) kept in the owner's Drive folder; served through the connector to project members
  fileUpload: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.vote);
    var data = String(b.data || '');
    if (data.length > 34000000) throw new Error('FILE_TOO_BIG');
    return lock_(function () {
      var t = rows_(SH_REF, REF_COLS), i = -1;
      t.v.forEach(function (r, k) { if (r[0] === b.id) i = k; });
      if (i < 0) throw new Error('NOT_FOUND');
      var folder = DriveApp.getFolderById(props_().getProperty('FOLDER_ID'));
      var name = str_(b.name || 'fulltext.pdf', 150).replace(/[\\/:*?"<>|]+/g, '_');
      var f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(data), str_(b.mime || 'application/pdf', 80), name));
      var r = t.v[i]; r[R.berkas_id] = f.getId(); r[R.berkas_nama] = name; r[R.diubah] = now_(); r[R.diubah_oleh] = acc.email; writeRow_(t.sh, i, r);
      log_(acc.email, 'unggah full-text', b.id);
      return { ok: true, fileId: f.getId(), name: name };
    });
  },
  fileGet: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.read);
    var t = rows_(SH_REF, REF_COLS), r = t.v.filter(function (x) { return x[0] === b.id; })[0];
    if (!r || !r[R.berkas_id]) throw new Error('NOT_FOUND');
    var f = DriveApp.getFileById(String(r[R.berkas_id])), blob = f.getBlob();
    return { ok: true, name: f.getName(), mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
  },

  // Data extraction and risk of bias: one entry per reviewer, plus the consensus entry kept by a lead reviewer
  extractions: function (b) { var acc = cekAkses_(b); need_(acc, CAN.read); return { ok: true, items: entries_(SH_EXT, EXT_COLS, acc, false) }; },
  extractSave: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.vote);
    if (b.consensus) need_(acc, CAN.lead);
    return lock_(function () {
      var who = b.consensus ? CONSENSUS : String(acc.email).toLowerCase(), t = rows_(SH_EXT, EXT_COLS), i = -1, s = JSON.stringify(b.data || {});
      if (s.length > CELL_MAX) throw new Error('TOO_BIG');
      t.v.forEach(function (r, k) { if (r[0] === b.id && String(r[1]) === who) i = k; });
      var row = [b.id, who, s, b.status === 'done' ? 'done' : 'draft', now_()];
      if (i >= 0) writeRow_(t.sh, i, row); else appendRows_(t.sh, [row]);
      log_(acc.email, 'ekstraksi' + (b.consensus ? ' konsensus' : ''), b.id);
      return { ok: true };
    });
  },
  robs: function (b) { var acc = cekAkses_(b); need_(acc, CAN.read); return { ok: true, items: entries_(SH_ROB, ROB_COLS, acc, true) }; },
  robSave: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.vote);
    if (b.consensus) need_(acc, CAN.lead);
    return lock_(function () {
      var who = b.consensus ? CONSENSUS : String(acc.email).toLowerCase(), tool = str_(b.tool, 40), t = rows_(SH_ROB, ROB_COLS), i = -1, s = JSON.stringify(b.data || {});
      if (s.length > CELL_MAX) throw new Error('TOO_BIG');
      t.v.forEach(function (r, k) { if (r[0] === b.id && String(r[1]) === tool && String(r[2]) === who) i = k; });
      var row = [b.id, tool, who, s, now_()];
      if (i >= 0) writeRow_(t.sh, i, row); else appendRows_(t.sh, [row]);
      log_(acc.email, 'risiko bias' + (b.consensus ? ' konsensus' : ''), b.id + ' ' + tool);
      return { ok: true };
    });
  },

  log: function (b) {
    var acc = cekAkses_(b); need_(acc, CAN.lead);
    var t = rows_(SH_LOG, ['waktu', 'email', 'aksi', 'keterangan']);
    return { ok: true, items: t.v.slice(-500).reverse().map(function (r) { return { at: iso_(r[0]), email: r[1], action: r[2], detail: r[3] }; }) };
  }
};

// Reviewers see their own entries and the consensus; lead reviewers and viewers see every entry
function entries_(name, cols, acc, withTool) {
  var t = rows_(name, cols), me = String(acc.email).toLowerCase(), all = CAN.seeVotes.indexOf(acc.role) >= 0, off = withTool ? 1 : 0;
  return t.v.filter(function (r) { var who = String(r[1 + off]); return all || who === me || who === CONSENSUS; }).map(function (r) {
    var data = {}; try { data = JSON.parse(String(r[2 + off]) || '{}'); } catch (x) { /* ignore */ }
    var o = { id: r[0], who: String(r[1 + off]), data: data, at: iso_(r[withTool ? 4 : 4]) };
    if (withTool) o.tool = String(r[1]); else o.status = String(r[3]);
    return o;
  });
}
