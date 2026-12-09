/**
 * ARsitu: Server Pusat (Google Apps Script + Google Spreadsheet)
 * ARsitu: central server for single sign-on, subscriptions, Mayar.id payments, and the ARsitu Collect and ARsitu Meta project registry.
 *
 * Yang disimpan server ini / What this server stores:
 *   - akun pengguna (email, nama, foto, metode masuk, hash kata sandi), masa aktif langganan per modul
 *   - riwayat aktivitas, transaksi Mayar, paket & harga
 *   - daftar proyek ARsitu Collect dan ARsitu Meta (nama, pemilik, URL konektor) dan keanggotaannya (email + peran)
 *   - Langganan Institusi: lembaga, paket kursi, anggota (email), pengelola, kode redeem, domain, permintaan penawaran
 *   - Ajak Teman: kode ajakan, siapa mengajak siapa, komisi/bonus per transaksi, permintaan penarikan dan rekening tujuannya
 * Yang TIDAK pernah disimpan / never stored here:
 *   - data penelitian: dataset ARsitu Stats, proyek ARsitu Q, formulir, jawaban responden, foto, tugas proyek,
 *     referensi, keputusan skrining, ekstraksi data, dan penilaian risiko bias ARsitu Meta.
 *     Semuanya tersimpan di Google Drive / browser milik pengguna sendiri (Collect dan Meta: lewat Konektor Data di Drive pemilik proyek).
 *
 * Pemasangan singkat (rincian: PEDOMAN-SERVER.md):
 *   1. Buat Google Spreadsheet baru "ARsitu Server" > Ekstensi > Apps Script.
 *   2. Tempel berkas ini sebagai Kode.gs dan appsscript.json (Setelan project > tampilkan file manifes).
 *   3. Isi CLIENT_ID dan ADMIN_EMAILS di bawah. Jalankan fungsi setup() sekali, izinkan akses.
 *      Setelah memperbarui kode ini (mis. versi 1.4.0 dengan Langganan Institusi), jalankan setup() sekali lagi: kolom, pengaturan, dan paket
 *      baru ditambahkan tanpa mengubah data yang sudah ada. Lalu Terapkan > Kelola deployment > edit > Versi baru (URL /exec tetap sama).
 *   4. Terapkan > Deployment baru > Aplikasi web: Jalankan sebagai "Saya", Akses "Siapa saja". Salin URL /exec ke config.js.
 *
 * Copyright (c) 2026 Anom Harjana & Rita Primayuni. ARsitu.
 */

// ====== PENGATURAN / SETTINGS ===========================================================================
var CLIENT_ID = '';            // OAuth Client ID Google (sama dengan googleClientId di config.js website)
var ADMIN_EMAILS = '';         // email admin dipisah koma, mis. 'anom@gmail.com,rita@gmail.com'
var APP_URL = '';              // alamat website, mis. 'https://arsitu.id/' (untuk tautan di email)
// =========================================================================================================

var APP_NAME = 'ARsitu';
var VERSION = '1.4.0';
var SESSION_DAYS = 30;
var MODULES = ['collect', 'stats', 'q', 'meta'];
var MODULE_NAMES = { collect: 'ARsitu Collect', stats: 'ARsitu Stats', q: 'ARsitu Q', meta: 'ARsitu Meta' };
var ROLES = { owner: 1, manager: 1, enumerator: 1, viewer: 1, reviewer: 1 };
// roles a project owner may give, per module (Collect: field team; Meta: review team)
var MODULE_ROLES = { collect: ['manager', 'enumerator', 'viewer'], meta: ['manager', 'reviewer', 'viewer'] };
var PROJECT_MODULES = ['collect', 'meta'];
var TYPES = { visit: 1, share: 1, cite: 1 };
var LOG_TYPES = { upload: 1, analysis: 1, export: 1, sample: 1, project: 1, rexport: 1, upgrade_click: 1, form: 1, submit: 1, import: 1, report: 1, ai: 1, transcribe: 1, query: 1, code: 1, screen: 1, extract: 1, rob: 1, meta: 1, search: 1, dedupe: 1, tutorial: 1 };
var SH = { users: 'pengguna', act: 'aktivitas', pay: 'pembayaran', plans: 'paket', proj: 'proyek', mem: 'anggota', set: 'pengaturan',
  events: 'events', totals: 'totals', visitors: 'visitors', dash: 'dasbor', ref: 'referal', wd: 'penarikan',
  org: 'lembaga', orgPack: 'lembaga_paket', orgMem: 'lembaga_anggota', quote: 'penawaran' };
var USER_COLS = ['email', 'google_id', 'nama', 'foto', 'metode', 'hash_sandi', 'garam', 'terdaftar', 'terakhir_masuk', 'jumlah_masuk',
  'collect_sampai', 'stats_sampai', 'q_sampai', 'status', 'versi_sesi', 'catatan', 'meta_sampai',
  'kode_referal', 'diajak_oleh', 'diajak_tgl', 'hadiah_referal'];   // new columns are always appended at the end
var U = {}; USER_COLS.forEach(function (c, i) { U[c] = i; });
var PAY_COLS = ['waktu', 'id_transaksi', 'email', 'nama', 'jumlah', 'id_produk', 'nama_produk', 'kode_paket', 'modul', 'bulan', 'status', 'diperiksa_api', 'aktif_sampai', 'catatan'];
var PLAN_COLS = ['kode', 'nama_id', 'nama_en', 'modul', 'bulan', 'harga', 'harga_coret', 'tautan_mayar', 'id_produk_mayar', 'aktif', 'unggulan', 'kuota_akun'];
// kuota_akun > 0 marks a Langganan Institusi plan (number of accounts); empty for personal plans
var PROJ_COLS = ['id', 'pemilik', 'nama', 'deskripsi', 'url_konektor', 'dibuat', 'diubah', 'status', 'isi_publik', 'modul'];   // modul: collect (kosong) | meta
var MEM_COLS = ['id_proyek', 'email', 'peran', 'ditambah_oleh', 'waktu'];
// Ajak Teman: one row per friend's transaction that earned something for the referrer, one row per withdrawal request
var REF_COLS = ['waktu', 'id_transaksi', 'pengajak', 'teman', 'kode_paket', 'jumlah', 'hadiah', 'komisi', 'hari', 'modul', 'status', 'catatan'];
// Langganan Institusi
var ORG_COLS = ['id', 'nama', 'pemilik', 'pengelola', 'kode_redeem', 'kode_aktif', 'domain', 'npwp', 'alamat', 'email_tagihan', 'status', 'dibuat', 'catatan'];
var ORGP_COLS = ['id_lembaga', 'id_transaksi', 'kode_paket', 'kuota', 'mulai', 'sampai', 'jumlah', 'jenis', 'waktu', 'no_kuitansi', 'catatan'];
var ORGM_COLS = ['id_lembaga', 'email', 'cara', 'ditambah_oleh', 'waktu', 'status'];
var QUOTE_COLS = ['waktu', 'email', 'nama', 'lembaga', 'jumlah_akun', 'durasi', 'telepon', 'pesan', 'status', 'catatan'];
var WD_COLS = ['id', 'waktu', 'email', 'nama', 'jumlah', 'metode', 'penyedia', 'nomor', 'atas_nama', 'status', 'diproses', 'diproses_oleh', 'catatan'];
var DEFAULT_SETTINGS = [
  ['free_collect_projects', 1, 'Paket gratis Collect: jumlah proyek'],
  ['free_collect_forms', 1, 'Paket gratis Collect: jumlah formulir per proyek'],
  ['free_collect_members', 50, 'Paket gratis Collect: jumlah anggota/enumerator per proyek'],
  ['pro_collect_projects', 50, 'Premium Collect: jumlah proyek'],
  ['pro_collect_forms', 200, 'Premium Collect: jumlah formulir per proyek'],
  ['pro_collect_members', 2000, 'Premium Collect: jumlah anggota per proyek'],
  ['free_meta_projects', 1, 'Paket gratis Meta: jumlah proyek review'],
  ['free_meta_records', 300, 'Paket gratis Meta: jumlah referensi per proyek'],
  ['free_meta_members', 2, 'Paket gratis Meta: jumlah anggota (reviewer) per proyek'],
  ['pro_meta_projects', 50, 'Premium Meta: jumlah proyek review'],
  ['pro_meta_records', 50000, 'Premium Meta: jumlah referensi per proyek'],
  ['pro_meta_members', 50, 'Premium Meta: jumlah anggota per proyek'],
  ['wajib_verifikasi_email', 'ya', 'Pendaftaran email + kata sandi wajib kode verifikasi (ya/tidak)'],
  ['ref_aktif', 'ya', 'Ajak Teman: aktif (ya/tidak)'],
  ['ref_persen', 5, 'Ajak Teman: bonus uang, persen dari setiap transaksi teman'],
  ['ref_min_tarik', 100000, 'Ajak Teman: saldo minimal untuk penarikan (Rp)'],
  ['ref_bulan', 12, 'Ajak Teman: transaksi teman dihitung selama sekian bulan sejak teman mendaftar'],
  ['ref_hari_persen', 10, 'Ajak Teman: tambahan masa aktif, persen dari lama paket teman (mis. 10% x 6 bulan = 18 hari)'],
  ['ref_hari_min', 3, 'Ajak Teman: tambahan masa aktif minimal per transaksi (hari)'],
  ['penjual_nama', 'ARsitu', 'Kuitansi lembaga: nama penjual'],
  ['penjual_alamat', '', 'Kuitansi lembaga: alamat penjual'],
  ['penjual_npwp', '', 'Kuitansi lembaga: NPWP penjual (opsional)'],
  ['penjual_kontak', '', 'Kuitansi lembaga: email/telepon penjual'],
  ['lembaga_maks_email_massal', 300, 'Langganan Institusi: maksimal email per impor massal']
];

// ------------------------------------------------------------------------------------------- setup
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), props = PropertiesService.getScriptProperties();
  function sheet(name, header) {
    var sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (header && sh.getLastRow() === 0) { sh.appendRow(header); sh.setFrozenRows(1); sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#E6F3F2'); }
    return sh;
  }
  sheet(SH.events, ['waktu', 'jenis', 'saluran', 'bahasa', 'versi', 'id_browser', 'modul']);
  var tot = sheet(SH.totals, ['kunci', 'nilai']);
  if (tot.getLastRow() < 2) tot.getRange(2, 1, 5, 2).setValues([['visits', 0], ['visitors', 0], ['shares', 0], ['cites', 0], ['since', new Date()]]);
  sheet(SH.visitors, ['id_browser', 'pertama_kali']);
  var us = sheet(SH.users, USER_COLS);
  ensureHeader(us, USER_COLS);
  try { us.getRange('K:M').setNumberFormat('yyyy-mm-dd hh:mm'); us.getRange('Q:Q').setNumberFormat('yyyy-mm-dd hh:mm'); us.getRange('T:T').setNumberFormat('yyyy-mm-dd hh:mm'); us.hideColumns(U.hash_sandi + 1, 2); } catch (x) { /* optional */ }
  sheet(SH.act, ['waktu', 'email', 'jenis', 'keterangan', 'modul']);
  sheet(SH.pay, PAY_COLS);
  var pl = sheet(SH.plans, PLAN_COLS);
  if (pl.getLastRow() < 2) { var rows = defaultPlans(); pl.getRange(2, 1, rows.length, PLAN_COLS.length).setValues(rows); }
  else { ensureHeader(pl, PLAN_COLS); addMissingPlans(pl); }
  ensureHeader(sheet(SH.proj, PROJ_COLS), PROJ_COLS);
  sheet(SH.mem, MEM_COLS);
  sheet(SH.ref, REF_COLS);
  sheet(SH.wd, WD_COLS);
  sheet(SH.org, ORG_COLS);
  var opk = sheet(SH.orgPack, ORGP_COLS);
  try { opk.getRange('E:F').setNumberFormat('yyyy-mm-dd hh:mm'); } catch (x) { /* optional */ }
  sheet(SH.orgMem, ORGM_COLS);
  sheet(SH.quote, QUOTE_COLS);
  var st = sheet(SH.set, ['kunci', 'nilai', 'keterangan']);
  if (st.getLastRow() < 2) st.getRange(2, 1, DEFAULT_SETTINGS.length, 3).setValues(DEFAULT_SETTINGS);
  else {
    var have = {}; st.getRange(2, 1, st.getLastRow() - 1, 1).getValues().forEach(function (r) { have[String(r[0])] = 1; });
    DEFAULT_SETTINGS.forEach(function (r) { if (!have[r[0]]) st.appendRow(r); });
  }
  CacheService.getScriptCache().remove('plans');
  if (!props.getProperty('SESSION_SECRET')) props.setProperty('SESSION_SECRET', Utilities.getUuid() + Utilities.getUuid());
  if (!props.getProperty('PASSWORD_PEPPER')) props.setProperty('PASSWORD_PEPPER', Utilities.getUuid() + Utilities.getUuid());
  if (!props.getProperty('WEBHOOK_KEY')) props.setProperty('WEBHOOK_KEY', Utilities.getUuid().replace(/-/g, ''));
  buildDashboard(ss);
  var url = ScriptApp.getService().getUrl();
  Logger.log('Kunci webhook Mayar: ' + props.getProperty('WEBHOOK_KEY'));
  Logger.log('URL webhook untuk Mayar (setelah deploy): ' + (url || '<URL /exec>') + '?a=mayar&key=' + props.getProperty('WEBHOOK_KEY'));
  return 'OK';
}

// Header cells for columns added in later versions (data rows are never moved)
function ensureHeader(sh, cols) {
  var have = sh.getLastColumn ? sh.getLastColumn() : cols.length;
  if (have >= cols.length) return;
  var head = sh.getRange(1, 1, 1, cols.length).getValues()[0];
  cols.forEach(function (c, i) { if (!head[i]) sh.getRange(1, i + 1).setValue(c); });
  try { sh.getRange(1, 1, 1, cols.length).setFontWeight('bold').setBackground('#E6F3F2'); } catch (x) { /* optional */ }
}
// Adds the plans of newer modules (e.g. ARsitu Meta) to an existing "paket" sheet without touching the rows already there
function addMissingPlans(sh) {
  var last = sh.getLastRow(), codes = {};
  if (last > 1) sh.getRange(2, 1, last - 1, 1).getValues().forEach(function (r) { codes[String(r[0])] = 1; });
  defaultPlans().forEach(function (r) { if (!codes[r[0]]) sh.appendRow(r); });
}
// Paket bawaan. Harga mudah diubah di lembar "paket". Kolom modul: collect, stats, q, meta, gabungan dua modul (mis. stats+meta) atau all.
// Paket "all" (All-in) selalu mencakup semua modul, termasuk ARsitu Meta.
function defaultPlans() {
  var T = [1, 3, 6, 12], out = [];
  var single = { 1: [30000, ''], 3: [79000, 90000], 6: [149000, 180000], 12: [249000, 360000] };
  var duo = { 1: [50000, 60000], 3: [135000, 180000], 6: [249000, 360000], 12: [419000, 720000] };
  var all = { 1: [70000, 90000], 3: [189000, 270000], 6: [349000, 540000], 12: [579000, 1080000] };
  function add(code, mods, nameId, nameEn, price) {
    T.forEach(function (m) { out.push([code + m, nameId + ' ' + m + ' bulan', nameEn + ' ' + m + (m > 1 ? ' months' : ' month'), mods, m, price[m][0], price[m][1], '', '', 'ya', m === 6 ? 'ya' : '', '']); });
  }
  add('collect', 'collect', 'ARsitu Collect', 'ARsitu Collect', single);
  add('stats', 'stats', 'ARsitu Stats', 'ARsitu Stats', single);
  add('q', 'q', 'ARsitu Q', 'ARsitu Q', single);
  add('cs', 'collect+stats', 'ARsitu Bundling Collect + Stats', 'ARsitu Bundle Collect + Stats', duo);
  add('cq', 'collect+q', 'ARsitu Bundling Collect + Q', 'ARsitu Bundle Collect + Q', duo);
  add('sq', 'stats+q', 'ARsitu Bundling Stats + Q', 'ARsitu Bundle Stats + Q', duo);
  add('meta', 'meta', 'ARsitu Meta', 'ARsitu Meta', single);
  add('sm', 'stats+meta', 'ARsitu Bundling Stats + Meta', 'ARsitu Bundle Stats + Meta', duo);
  add('all', 'all', 'ARsitu All-in', 'ARsitu All-in', all);
  // Langganan Institusi: All-in for N accounts, 6 or 12 months. Price = N x All-in price minus a tiered discount.
  var tiers = [[10, 20], [30, 30], [50, 35], [100, 40]];
  tiers.forEach(function (t) {
    [6, 12].forEach(function (m) {
      var full = t[0] * all[m][0], price = Math.round(full * (100 - t[1]) / 100 / 1000) * 1000;
      out.push(['lbg' + t[0] + '-' + m, 'ARsitu Lembaga ' + t[0] + ' akun ' + m + ' bulan', 'ARsitu Institution ' + t[0] + ' accounts ' + m + ' months', 'all', m, price, full, '', '', 'ya', t[0] === 30 && m === 12 ? 'ya' : '', t[0]]);
    });
  });
  return out;
}

function buildDashboard(ss) {
  var d = ss.getSheetByName(SH.dash) || ss.insertSheet(SH.dash);
  d.clear();
  d.getRange('A1').setValue('ARsitu: dasbor admin').setFontWeight('bold').setFontSize(14);
  d.getRange('A3').setValue('Ringkasan').setFontWeight('bold');
  d.getRange('A4:B22').setFormulas([
    ['="Kunjungan"', '=totals!B2'], ['="Pengunjung unik"', '=totals!B3'],
    ['="Pengguna terdaftar"', '=MAX(0,COUNTA(pengguna!A:A)-1)'],
    ['="Collect aktif"', '=COUNTIF(pengguna!K:K,">"&NOW())'],
    ['="Stats aktif"', '=COUNTIF(pengguna!L:L,">"&NOW())'],
    ['="Q aktif"', '=COUNTIF(pengguna!M:M,">"&NOW())'],
    ['="Meta aktif"', '=COUNTIF(pengguna!Q:Q,">"&NOW())'],
    ['="Proyek Collect"', '=COUNTIFS(proyek!H:H,"aktif",proyek!J:J,"<>meta")'],
    ['="Proyek Meta"', '=COUNTIFS(proyek!H:H,"aktif",proyek!J:J,"meta")'],
    ['="Anggota proyek"', '=MAX(0,COUNTA(anggota!A:A)-1)'],
    ['="Pembayaran berhasil"', '=COUNTIF(pembayaran!K:K,"diterapkan")'],
    ['="Pendapatan total (Rp)"', '=SUMIF(pembayaran!K:K,"diterapkan",pembayaran!E:E)'],
    ['="Pembayaran perlu dicek"', '=COUNTIF(pembayaran!K:K,"perlu dicek")'],
    ['="Ajak Teman: bonus uang (Rp)"', '=SUMIFS(referal!H:H,referal!G:G,"uang",referal!K:K,"masuk")'],
    ['="Ajak Teman: penarikan menunggu"', '=COUNTIF(penarikan!J:J,"menunggu")'],
    ['="Ajak Teman: sudah ditransfer (Rp)"', '=SUMIF(penarikan!J:J,"ditransfer",penarikan!E:E)'],
    ['="Lembaga terdaftar"', '=COUNTA(lembaga!A2:A)'],
    ['="Akun lembaga (kursi terisi)"', '=COUNTIF(lembaga_anggota!F:F,"aktif")'],
    ['="Versi server"', '="' + VERSION + '"']]);
  d.getRange('D3').setValue('Pendapatan per bulan').setFontWeight('bold');
  d.getRange('D4').setFormula('=IFERROR(QUERY(pembayaran!A:K,"select year(A), month(A)+1, sum(E), count(E) where K = \'diterapkan\' group by year(A), month(A)+1 order by year(A) desc, month(A)+1 desc label year(A) \'Tahun\', month(A)+1 \'Bulan\', sum(E) \'Rp\', count(E) \'Transaksi\'",1),"Belum ada data")');
  d.getRange('I3').setValue('Pendapatan per paket').setFontWeight('bold');
  d.getRange('I4').setFormula('=IFERROR(QUERY(pembayaran!A:K,"select H, sum(E), count(E) where K = \'diterapkan\' group by H order by sum(E) desc label H \'Paket\', sum(E) \'Rp\', count(E) \'Transaksi\'",1),"Belum ada data")');
  d.getRange('M3').setValue('Pengguna baru per hari').setFontWeight('bold');
  d.getRange('M4').setFormula('=IFERROR(QUERY(pengguna!A:H,"select toDate(H), count(A) where A is not null group by toDate(H) order by toDate(H) desc label toDate(H) \'Tanggal\', count(A) \'Pengguna\'",1),"Belum ada data")');
  d.getRange('P3').setValue('Aktivitas per modul').setFontWeight('bold');
  d.getRange('P4').setFormula('=IFERROR(QUERY(aktivitas!A:E,"select E, C, count(C) where C is not null group by E, C order by count(C) desc label E \'Modul\', C \'Jenis\', count(C) \'Jumlah\'",1),"Belum ada data")');
  d.setColumnWidths(1, 20, 115);
  ss.setActiveSheet(d);
}

// ------------------------------------------------------------------------------------------- routing
function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.a === 'hit') return out(record(p), p.callback);
    if (p.a === 'stats') return out(stats(), p.callback);
    if (p.a === 'plans') return out(plans(), p.callback);
    if (p.a === 'publicProject') return out(publicProject({ id: p.id }), p.callback);
    if (p.a === 'mayar') return out(webhookStatus(p), p.callback);
    return out({ ok: true, app: APP_NAME + ' server', version: VERSION }, p.callback);
  } catch (err) {
    return out({ ok: false, error: String(err && err.message || err) }, p.callback);
  }
}

function doPost(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.a === 'mayar') { var res; try { res = mayarWebhook(p, e); } catch (x) { res = { ok: false, error: String(x && x.message || x) }; } noteHook(p, e, res); return out(res); }
    if (p.a === 'hit' || p.a === 'stats') return doGet(e);
    var body = {};
    try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return out({ ok: false, error: 'BAD_JSON' }); }
    if (!body.app && p.app) body.app = p.app;
    var fn = ACTIONS[body.a];
    if (!fn) return out({ ok: false, error: 'UNKNOWN' });
    return out(fn(body));
  } catch (err) {
    return out({ ok: false, error: String(err && err.message || err) });
  }
}

var ACTIONS = {
  // akun
  login: function (b) { return login(b); },
  register: function (b) { return register(b); },
  registerVerify: function (b) { return registerVerify(b); },
  passwordLogin: function (b) { return passwordLogin(b); },
  forgot: function (b) { return forgot(b); },
  reset: function (b) { return resetPassword(b); },
  me: function (b) { return me(b); },
  updateProfile: function (b) { return updateProfile(b); },
  setPassword: function (b) { return setPassword(b); },
  logoutAll: function (b) { return logoutAll(b); },
  history: function (b) { return history(b); },
  log: function (b) { return logActivity(b); },
  plans: function () { return plans(); },
  // ARsitu Collect & ARsitu Meta (body.app = 'meta' for Meta projects)
  projects: function (b) { return listProjects(b); },
  projectCreate: function (b) { return createProject(b); },
  projectUpdate: function (b) { return updateProject(b); },
  projectDelete: function (b) { return deleteProject(b); },
  members: function (b) { return listMembers(b); },
  memberAdd: function (b) { return addMember(b); },
  memberRemove: function (b) { return removeMember(b); },
  memberRole: function (b) { return setMemberRole(b); },
  publicProject: function (b) { return publicProject(b); },
  access: function (b) { return access(b); },
  // Ajak Teman (pengguna) & admin
  referral: function (b) { return referralInfo(b); },
  referralChoice: function (b) { return referralChoice(b); },
  withdrawRequest: function (b) { return withdrawRequest(b); },
  withdrawCancel: function (b) { return withdrawCancel(b); },
  adminReferral: function (b) { return adminReferral(b); },
  adminWithdrawal: function (b) { return adminWithdrawal(b); },
  // Langganan Institusi
  orgMine: function (b) { return orgMine(b); },
  orgGet: function (b) { return orgGet(b); },
  orgUpdate: function (b) { return orgUpdate(b); },
  orgMembersAdd: function (b) { return orgMembersAdd(b); },
  orgMemberRemove: function (b) { return orgMemberRemove(b); },
  orgManagers: function (b) { return orgManagers(b); },
  orgCode: function (b) { return orgCode(b); },
  orgDomains: function (b) { return orgDomains(b); },
  orgIntent: function (b) { return orgIntent(b); },
  orgRedeem: function (b) { return orgRedeem(b); },
  orgLeave: function (b) { return orgLeave(b); },
  orgQuote: function (b) { return orgQuote(b); },
  adminOrgs: function (b) { return adminOrgs(b); },
  adminOrgSave: function (b) { return adminOrgSave(b); },
  adminQuote: function (b) { return adminQuote(b); }
};

function out(obj, callback) {
  var s = JSON.stringify(obj);
  if (callback && /^[A-Za-z_$][\w$]{0,60}$/.test(callback)) return ContentService.createTextOutput(callback + '(' + s + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.JSON);
}
function clean(v, re, max) { v = String(v || '').slice(0, max); return re.test(v) ? v : ''; }
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function withLock(fn) { var lock = LockService.getScriptLock(); lock.waitLock(20000); try { return fn(); } finally { lock.releaseLock(); } }
function iso(v) { return v instanceof Date ? v.toISOString() : (v ? String(v) : ''); }
function asDate(v) { if (v instanceof Date) return v; if (!v) return null; var d = new Date(v); return isNaN(d.getTime()) ? null : d; }
function normEmail(e) { e = String(e || '').trim().toLowerCase(); return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && e.length <= 120 ? e : ''; }
function isAdmin(email) { return String(ADMIN_EMAILS || '').toLowerCase().split(/[\s,;]+/).indexOf(String(email).toLowerCase()) >= 0; }
function setting(key) {
  var cache = CacheService.getScriptCache(), hit = cache.get('set_' + key);
  if (hit !== null && hit !== undefined) return hit;
  var sh = ss_().getSheetByName(SH.set), v = null;
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) { if (String(r[0]) === key) v = r[1]; });
  if (v === null) DEFAULT_SETTINGS.forEach(function (r) { if (r[0] === key) v = r[1]; });
  cache.put('set_' + key, String(v), 300);
  return String(v);
}

// ------------------------------------------------------------------------------------------- sessions (HMAC-SHA256)
function b64(s) { return Utilities.base64EncodeWebSafe(s).replace(/=+$/, ''); }
function unb64(s) { return Utilities.newBlob(Utilities.base64DecodeWebSafe(s + '==='.slice((s.length + 3) % 4))).getDataAsString(); }
function sign(payload) {
  var secret = PropertiesService.getScriptProperties().getProperty('SESSION_SECRET');
  if (!secret) throw new Error('SETUP_NEEDED');
  return b64(Utilities.computeHmacSha256Signature(payload, secret));
}
function makeSession(email, method, ver) {
  var payload = b64(JSON.stringify({ e: email, m: method, v: Number(ver) || 0, x: Date.now() + SESSION_DAYS * 864e5 }));
  return payload + '.' + sign(payload);
}
function readSession(tok) {
  var parts = String(tok || '').split('.');
  if (parts.length !== 2 || sign(parts[0]) !== parts[1]) throw new Error('SESSION_INVALID');
  var p = JSON.parse(unb64(parts[0]));
  if (!p.x || p.x < Date.now()) throw new Error('SESSION_EXPIRED');
  return p;
}
// session + user row, checking that the session was not revoked (password change, "log out everywhere")
function sessionUser(tok) {
  var s = readSession(tok), u = findUser(s.e);
  if (!u) throw new Error('SESSION_INVALID');
  if ((Number(u.v[U.versi_sesi]) || 0) !== (Number(s.v) || 0)) throw new Error('SESSION_REVOKED');
  if (String(u.v[U.status]) === 'diblokir') throw new Error('AUTH_BLOCKED');
  return { s: s, u: u, email: s.e };
}

// ------------------------------------------------------------------------------------------- passwords
function hashPassword(pw, salt) {
  var pepper = PropertiesService.getScriptProperties().getProperty('PASSWORD_PEPPER') || '';
  var h = salt + ':' + pw;
  for (var i = 0; i < 300; i++) h = b64(Utilities.computeHmacSha256Signature(h + ':' + salt, pepper));
  return h;
}
function strongEnough(pw) { pw = String(pw || ''); return pw.length >= 8 && pw.length <= 128 && /[A-Za-z]/.test(pw) && /[0-9]/.test(pw); }
function tooManyTries(key, max) {
  var c = CacheService.getScriptCache(), n = Number(c.get(key) || 0);
  if (n >= max) return true;
  c.put(key, String(n + 1), 900);
  return false;
}
function code6() { var n = ''; for (var i = 0; i < 6; i++) n += Math.floor(Math.random() * 10); return n; }
function sendMail(to, subject, text) {
  var html = '<div style="font-family:Inter,Arial,sans-serif;font-size:14px;color:#0B2A2C;max-width:520px">' +
    '<div style="font-size:22px;margin-bottom:12px"><b style="color:#0E8C86">AR</b><span style="font-weight:300">situ</span></div>' +
    text.replace(/\n/g, '<br>') + '<p style="color:#6b7f80;font-size:12px;margin-top:24px">ARsitu · aplikasi riset terpadu' + (APP_URL ? ' · ' + APP_URL : '') + '</p></div>';
  MailApp.sendEmail({ to: to, subject: subject, htmlBody: html, body: text, name: 'ARsitu' });
}

// ------------------------------------------------------------------------------------------- users
function findUser(email) {
  var sh = ss_().getSheetByName(SH.users), f = sh.getRange('A:A').createTextFinder(email).matchEntireCell(true).matchCase(false).findNext();
  if (!f) return null;
  var row = f.getRow(), v = sh.getRange(row, 1, 1, USER_COLS.length).getValues()[0];
  return { row: row, v: v };
}
function newUserRow(email, o) {
  var now = new Date(), r = USER_COLS.map(function () { return ''; });
  r[U.email] = email; r[U.google_id] = o.sub || ''; r[U.nama] = o.name || ''; r[U.foto] = o.picture || ''; r[U.metode] = o.method || '';
  r[U.hash_sandi] = o.hash || ''; r[U.garam] = o.salt || ''; r[U.terdaftar] = now; r[U.terakhir_masuk] = o.login ? now : ''; r[U.jumlah_masuk] = o.login ? 1 : 0;
  r[U.status] = 'aktif'; r[U.versi_sesi] = 0; r[U.catatan] = o.note || '';
  return r;
}
function setCells(row, obj) {
  var sh = ss_().getSheetByName(SH.users);
  Object.keys(obj).forEach(function (k) { sh.getRange(row, U[k] + 1).setValue(obj[k]); });
}
function modulesOf(v) {
  var m = {}, now = Date.now();
  MODULES.forEach(function (k) {
    var d = asDate(v[U[k + '_sampai']]);
    // All-in bought before ARsitu Meta existed: whoever holds Collect, Stats and Q also gets Meta until the earliest of the three
    if (k === 'meta') {
      var ds = ['collect', 'stats', 'q'].map(function (x) { return asDate(v[U[x + '_sampai']]); });
      if (ds.every(function (x) { return x && x.getTime() > now; })) {
        var lo = ds.reduce(function (a, b) { return a.getTime() <= b.getTime() ? a : b; });
        if (!d || lo.getTime() > d.getTime()) d = lo;
      }
    }
    m[k] = { active: !!(d && d.getTime() > now), until: d ? d.toISOString() : '' };
  });
  // Langganan Institusi: an active seat gives the org's modules until the later of the personal and the org date
  var oa = null;
  try { oa = orgAccessFor(String(v[U.email] || '').toLowerCase()); } catch (x) { oa = null; }
  if (oa) oa.modules.forEach(function (k) {
    if (!m[k]) return;
    var cur = m[k].until ? new Date(m[k].until).getTime() : 0;
    if (oa.until.getTime() > cur) m[k] = { active: true, until: oa.until.toISOString(), org: oa.name, orgId: oa.id };
  });
  return m;
}
function userOut(v, app) {
  var mods = modulesOf(v), a = mods[app] || null;
  var method = String(v[U.metode] || '');
  return { email: v[U.email], name: v[U.nama], picture: v[U.foto], created: iso(v[U.terdaftar]), method: method,
    hasPassword: !!v[U.hash_sandi], google: /google/.test(method), modules: mods, admin: isAdmin(v[U.email]),
    // compatibility with ARsitu Stats / ARsitu Q (one plan for the calling module)
    plan: a && a.active ? 'premium' : 'free', premiumUntil: a && a.active ? a.until : '' };
}
function act(email, type, detail, mod) { ss_().getSheetByName(SH.act).appendRow([new Date(), email, type, String(detail || '').slice(0, 200), mod || '']); }
function loginDone(u, method, body) {
  var sh = ss_().getSheetByName(SH.users), now = new Date();
  if (body.ref) { try { attachReferral(u, body.ref); } catch (x) { /* a bad code never blocks signing in */ } }
  try { orgDomainJoin(String(u.v[U.email]).toLowerCase(), true); } catch (x) { /* never blocks signing in */ }
  sh.getRange(u.row, U.terakhir_masuk + 1, 1, 2).setValues([[now, Number(u.v[U.jumlah_masuk] || 0) + 1]]);
  act(u.v[U.email], 'login', method + ' ' + (body.lang || '') + ' ' + (body.v || ''), body.app || 'portal');
  u = findUser(u.v[U.email]);
  return { ok: true, session: makeSession(u.v[U.email], method, u.v[U.versi_sesi]), user: userOut(u.v, body.app) };
}

// Google sign-in: verify the access token with Google, then create or update the account
function login(body) {
  var tok = String(body.accessToken || '');
  if (!tok) throw new Error('AUTH_MISSING');
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + encodeURIComponent(tok), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('AUTH_INVALID');
  var info = JSON.parse(r.getContentText());
  if (CLIENT_ID && info.aud !== CLIENT_ID && info.azp !== CLIENT_ID) throw new Error('AUTH_CLIENT');
  if (!info.email || String(info.email_verified) !== 'true') throw new Error('AUTH_EMAIL');
  var email = String(info.email).toLowerCase(), sub = String(info.sub || '');
  var prof = {};
  try { var pr = UrlFetchApp.fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true }); if (pr.getResponseCode() === 200) prof = JSON.parse(pr.getContentText()); } catch (x) { /* optional */ }
  return withLock(function () {
    var sh = ss_().getSheetByName(SH.users), u = findUser(email);
    if (!u) { sh.appendRow(newUserRow(email, { sub: sub, name: prof.name, picture: prof.picture, method: 'google' })); u = findUser(email); }
    else {
      if (String(u.v[U.status]) === 'diblokir') throw new Error('AUTH_BLOCKED');
      var m = String(u.v[U.metode] || ''), nm = /google/.test(m) ? m : (m ? m + '+google' : 'google');
      setCells(u.row, { google_id: sub || u.v[U.google_id], nama: u.v[U.nama] || prof.name || '', foto: prof.picture || u.v[U.foto], metode: nm });
      u = findUser(email);
    }
    return loginDone(u, 'google', body);
  });
}

// Email + password: step 1 sends a 6-digit code to prove the address belongs to the person
function register(body) {
  var email = normEmail(body.email), name = String(body.name || '').trim().slice(0, 80);
  if (!email) throw new Error('EMAIL_INVALID');
  if (!strongEnough(body.password)) throw new Error('PASSWORD_WEAK');
  if (tooManyTries('reg_' + email, 5)) throw new Error('RATE_LIMIT');
  var u = findUser(email);
  if (u && u.v[U.hash_sandi]) throw new Error('EMAIL_EXISTS');
  var salt = Utilities.getUuid(), pending = { email: email, name: name, salt: salt, hash: hashPassword(String(body.password), salt) };
  if (!/^(ya|yes|1|true)$/i.test(setting('wajib_verifikasi_email'))) return finishRegister(pending, body);
  var code = code6();
  CacheService.getScriptCache().put('regc_' + email, JSON.stringify({ c: code, p: pending, n: 0 }), 1800);
  sendMail(email, 'Kode verifikasi ARsitu: ' + code, 'Halo' + (name ? ' ' + name : '') + ',\n\nKode verifikasi pendaftaran ARsitu Anda: <b style="font-size:20px;letter-spacing:3px">' + code + '</b>\nKode berlaku 30 menit. Abaikan email ini bila Anda tidak mendaftar.\n\nYour ARsitu verification code is ' + code + ' (valid for 30 minutes).');
  return { ok: true, verify: true };
}
function registerVerify(body) {
  var email = normEmail(body.email), cache = CacheService.getScriptCache(), raw = cache.get('regc_' + email);
  if (!email || !raw) throw new Error('CODE_EXPIRED');
  var st = JSON.parse(raw);
  if (String(body.code || '').trim() !== st.c) {
    st.n = (st.n || 0) + 1;
    if (st.n >= 5) cache.remove('regc_' + email); else cache.put('regc_' + email, JSON.stringify(st), 1800);
    throw new Error('CODE_WRONG');
  }
  cache.remove('regc_' + email);
  return finishRegister(st.p, body);
}
function finishRegister(p, body) {
  return withLock(function () {
    var sh = ss_().getSheetByName(SH.users), u = findUser(p.email);
    if (!u) { sh.appendRow(newUserRow(p.email, { name: p.name, method: 'sandi', hash: p.hash, salt: p.salt })); u = findUser(p.email); }
    else {
      if (u.v[U.hash_sandi]) throw new Error('EMAIL_EXISTS');
      var m = String(u.v[U.metode] || '');
      setCells(u.row, { hash_sandi: p.hash, garam: p.salt, nama: u.v[U.nama] || p.name, metode: m ? (/sandi/.test(m) ? m : m + '+sandi') : 'sandi' });
      u = findUser(p.email);
    }
    act(p.email, 'register', 'email', body.app || 'portal');
    return loginDone(u, 'sandi', body);
  });
}
function passwordLogin(body) {
  var email = normEmail(body.email);
  if (!email) throw new Error('EMAIL_INVALID');
  if (tooManyTries('pwl_' + email, 8)) throw new Error('RATE_LIMIT');
  var u = findUser(email);
  if (!u || !u.v[U.hash_sandi]) throw new Error('LOGIN_FAILED');
  if (hashPassword(String(body.password || ''), String(u.v[U.garam])) !== String(u.v[U.hash_sandi])) throw new Error('LOGIN_FAILED');
  if (String(u.v[U.status]) === 'diblokir') throw new Error('AUTH_BLOCKED');
  CacheService.getScriptCache().remove('pwl_' + email);
  return withLock(function () { return loginDone(findUser(email), 'sandi', body); });
}
function forgot(body) {
  var email = normEmail(body.email);
  if (!email) throw new Error('EMAIL_INVALID');
  if (tooManyTries('fgt_' + email, 3)) throw new Error('RATE_LIMIT');
  var u = findUser(email);
  if (u) { // the answer is the same whether or not the account exists
    var code = code6();
    CacheService.getScriptCache().put('rstc_' + email, JSON.stringify({ c: code, n: 0 }), 1800);
    sendMail(email, 'Atur ulang kata sandi ARsitu: ' + code, 'Kode untuk mengatur ulang kata sandi ARsitu Anda: <b style="font-size:20px;letter-spacing:3px">' + code + '</b>\nKode berlaku 30 menit. Bila Anda tidak memintanya, abaikan email ini.\n\nYour ARsitu password reset code is ' + code + '.');
  }
  return { ok: true };
}
function resetPassword(body) {
  var email = normEmail(body.email), cache = CacheService.getScriptCache(), raw = cache.get('rstc_' + email);
  if (!email || !raw) throw new Error('CODE_EXPIRED');
  var st = JSON.parse(raw);
  if (String(body.code || '').trim() !== st.c) { st.n++; if (st.n >= 5) cache.remove('rstc_' + email); else cache.put('rstc_' + email, JSON.stringify(st), 1800); throw new Error('CODE_WRONG'); }
  if (!strongEnough(body.password)) throw new Error('PASSWORD_WEAK');
  cache.remove('rstc_' + email);
  return withLock(function () {
    var u = findUser(email); if (!u) throw new Error('CODE_EXPIRED');
    var salt = Utilities.getUuid(), m = String(u.v[U.metode] || '');
    setCells(u.row, { hash_sandi: hashPassword(String(body.password), salt), garam: salt, versi_sesi: (Number(u.v[U.versi_sesi]) || 0) + 1, metode: /sandi/.test(m) ? m : (m ? m + '+sandi' : 'sandi') });
    act(email, 'password_reset', '', body.app || 'portal');
    return loginDone(findUser(email), 'sandi', body);
  });
}
function me(body) {
  var x = sessionUser(body.session);
  try { orgDomainJoin(x.email, false); } catch (e) { /* ignore */ }
  return { ok: true, user: userOut(x.u.v, body.app) };
}
function updateProfile(body) {
  var x = sessionUser(body.session), name = String(body.name || '').trim().slice(0, 80);
  if (!name) throw new Error('NAME_EMPTY');
  withLock(function () { setCells(x.u.row, { nama: name }); });
  return { ok: true, user: userOut(findUser(x.email).v, body.app) };
}
// set or change the password (Google accounts may add one, so team members can also sign in on shared devices)
function setPassword(body) {
  var x = sessionUser(body.session), u = x.u;
  if (u.v[U.hash_sandi] && hashPassword(String(body.old || ''), String(u.v[U.garam])) !== String(u.v[U.hash_sandi])) throw new Error('PASSWORD_OLD');
  if (!strongEnough(body.password)) throw new Error('PASSWORD_WEAK');
  return withLock(function () {
    var salt = Utilities.getUuid(), m = String(u.v[U.metode] || ''), ver = (Number(u.v[U.versi_sesi]) || 0) + 1;
    setCells(u.row, { hash_sandi: hashPassword(String(body.password), salt), garam: salt, versi_sesi: ver, metode: /sandi/.test(m) ? m : (m ? m + '+sandi' : 'sandi') });
    act(x.email, 'password_change', '', body.app || 'portal');
    var nu = findUser(x.email);
    return { ok: true, session: makeSession(x.email, x.s.m, ver), user: userOut(nu.v, body.app) };
  });
}
function logoutAll(body) {
  var x = sessionUser(body.session);
  withLock(function () { setCells(x.u.row, { versi_sesi: (Number(x.u.v[U.versi_sesi]) || 0) + 1 }); act(x.email, 'logout_all', '', body.app || 'portal'); });
  return { ok: true };
}
function history(body) {
  var x = sessionUser(body.session), e = x.email, sh = ss_().getSheetByName(SH.act), last = sh.getLastRow(), items = [];
  if (last > 1) {
    var start = Math.max(2, last - 4000), vals = sh.getRange(start, 1, last - start + 1, 5).getValues();
    for (var i = vals.length - 1; i >= 0 && items.length < 150; i--) if (String(vals[i][1]).toLowerCase() === e && (!body.app || !vals[i][4] || vals[i][4] === body.app || body.all)) items.push({ time: iso(vals[i][0]), type: vals[i][2], detail: vals[i][3], app: vals[i][4] });
  }
  var ps = ss_().getSheetByName(SH.pay), pl = ps.getLastRow(), pays = [];
  if (pl > 1) ps.getRange(2, 1, pl - 1, PAY_COLS.length).getValues().forEach(function (r) {
    if (String(r[2]).toLowerCase() === e) pays.push({ time: iso(r[0]), id: r[1], amount: r[4], product: r[6], plan: r[7], modules: r[8], months: r[9], status: r[10], until: iso(r[12]) });
  });
  return { ok: true, items: items, payments: pays.reverse() };
}
function logActivity(body) {
  var x = readSession(body.session), type = String(body.type || '');
  if (!LOG_TYPES[type]) return { ok: false, error: 'type' };
  var cache = CacheService.getScriptCache(), ck = 'l_' + x.e, n = Number(cache.get(ck) || 0);
  if (n >= 150) return { ok: false, error: 'rate' };
  cache.put(ck, String(n + 1), 600);
  withLock(function () { act(x.e, type, body.detail, body.app || ''); });
  return { ok: true };
}

// ------------------------------------------------------------------------------------------- plans
function modsOfPlan(m) { m = String(m || '').toLowerCase(); return m === 'all' ? MODULES.slice() : m.split(/[+, ]+/).filter(function (x) { return MODULES.indexOf(x) >= 0; }); }
function plans() {
  var cache = CacheService.getScriptCache(), hit = cache.get('plans');
  if (hit) return JSON.parse(hit);
  var sh = ss_().getSheetByName(SH.plans), last = sh.getLastRow(), list = [], orgList = [];
  if (last > 1) sh.getRange(2, 1, last - 1, PLAN_COLS.length).getValues().forEach(function (r) {
    if (!r[0] || /^(tidak|no|0|false)$/i.test(String(r[9]))) return;
    var o = { code: String(r[0]), name: { id: String(r[1]), en: String(r[2] || r[1]) }, modules: modsOfPlan(r[3]), months: Number(r[4]) || 1, price: Number(r[5]) || 0,
      was: Number(r[6]) || 0, link: String(r[7] || ''), best: /^(ya|yes|1|true)$/i.test(String(r[10])) };
    if (Number(r[11]) > 0) { o.seats = Number(r[11]); orgList.push(o); } else list.push(o);
  });
  var free = { collect: { projects: Number(setting('free_collect_projects')), forms: Number(setting('free_collect_forms')), members: Number(setting('free_collect_members')) } };
  var res = { ok: true, plans: list, orgPlans: orgList, free: free };
  cache.put('plans', JSON.stringify(res), 300);
  return res;
}
// The Mayar product is matched by product ID, then by exact product name (= nama_id / nama_en), then by a unique price
function planFor(productId, productName, amount) {
  var sh = ss_().getSheetByName(SH.plans), last = sh.getLastRow(); if (last < 2) return null;
  var rows = sh.getRange(2, 1, last - 1, PLAN_COLS.length).getValues(), i, nm = String(productName || '').trim().toLowerCase();
  for (i = 0; i < rows.length; i++) if (productId && String(rows[i][8]) && String(rows[i][8]) === String(productId)) return rows[i];
  for (i = 0; i < rows.length; i++) if (nm && (String(rows[i][1]).trim().toLowerCase() === nm || String(rows[i][2]).trim().toLowerCase() === nm)) return rows[i];
  var byPrice = rows.filter(function (r) { return Number(r[5]) && Number(amount) === Number(r[5]); });
  return byPrice.length === 1 ? byPrice[0] : null;
}

// ------------------------------------------------------------------------------------------- Mayar.id webhook
// URL to register in Mayar (Integrasi > Webhook): <URL /exec>?a=mayar&key=<WEBHOOK_KEY from setup()>
// Optional: Script property MAYAR_API_KEY makes the server double-check every payment with the Mayar API.
function mayarWebhook(p, e) {
  if (!p) { Logger.log('mayarWebhook() dipanggil otomatis oleh Mayar. Untuk mengetes, jalankan cekWebhook().'); return { ok: false, error: 'RUN_cekWebhook' }; }
  var props = PropertiesService.getScriptProperties();
  if (!p.key || p.key !== props.getProperty('WEBHOOK_KEY')) return { ok: false, error: 'KEY' };
  var body = {};
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (x) { return { ok: false, error: 'BAD_JSON' }; }
  var ev = String(body.event || body['event.received'] || body.type || ''), d = body.data || {};
  if (/^test/i.test(ev)) return { ok: true, statusCode: 200, messages: 'success', test: true, app: APP_NAME };
  if (ev && ev !== 'payment.received') { act(String(d.customerEmail || '').toLowerCase(), 'mayar_' + ev.replace(/[^a-zA-Z.]/g, ''), String(d.productName || ''), 'billing'); return { ok: true, ignored: ev }; }
  var id = String(d.id || d.transactionId || ''), email = String(d.customerEmail || '').trim().toLowerCase(), amount = Number(d.amount) || 0;
  if (!id || !email) return { ok: false, error: 'DATA' };
  return withLock(function () {
    var ps = ss_().getSheetByName(SH.pay);
    if (ps.getRange('B:B').createTextFinder(id).matchEntireCell(true).findNext()) return { ok: true, duplicate: true };
    var plan = planFor(d.productId, d.productName, amount), verified = 'tidak', status = 'diterapkan', note = '', until = '';
    var apiKey = props.getProperty('MAYAR_API_KEY');
    if (apiKey) {
      try {
        var base = props.getProperty('MAYAR_API_BASE') || 'https://api.mayar.id/hl/v2';
        var r = UrlFetchApp.fetch(base + '/transactions/' + encodeURIComponent(id), { headers: { Authorization: 'Bearer ' + apiKey }, muteHttpExceptions: true });
        var j = JSON.parse(r.getContentText() || '{}'), td = j.data || {};
        var tEmail = String((td.customer && td.customer.email) || td.customerEmail || '').toLowerCase();
        if (r.getResponseCode() === 200 && /^(paid|success|settled)$/i.test(String(td.status)) && (!tEmail || tEmail === email)) verified = 'ya';
        else { verified = 'gagal'; status = 'perlu dicek'; note = 'Status API: ' + r.getResponseCode() + ' ' + String(td.status || j.messages || ''); }
      } catch (x) { verified = 'gagal'; status = 'perlu dicek'; note = String(x && x.message || x).slice(0, 150); }
    } else if (d.status === false || /^(unpaid|failed|expired)$/i.test(String(d.status))) { status = 'perlu dicek'; note = 'Status webhook: ' + d.status; }
    if (!plan) { status = 'perlu dicek'; note = (note ? note + '; ' : '') + 'Paket tidak dikenali (samakan nama produk Mayar dengan kolom nama_id, atau isi id_produk_mayar di lembar paket)'; }
    var mods = plan ? modsOfPlan(plan[3]) : [], isOrg = !!(plan && Number(plan[11]) > 0);
    if (status === 'diterapkan' && isOrg) {
      var og = applyOrgPurchase(email, String(d.customerName || ''), plan, id, amount);
      until = og.until; note = (note ? note + '; ' : '') + og.note;
    } else if (status === 'diterapkan') until = extendModules(email, d.customerName, mods, Number(plan[4]) || 1);
    var refNote = '';
    if (status === 'diterapkan' && !isOrg) { try { refNote = creditReferral(email, id, plan, amount, mods); } catch (x) { refNote = 'referal gagal: ' + String(x && x.message || x).slice(0, 80); } }
    if (refNote) note = (note ? note + '; ' : '') + refNote;
    ps.appendRow([new Date(), id, email, String(d.customerName || ''), amount, String(d.productId || ''), String(d.productName || ''), plan ? plan[0] : '', mods.join('+'), plan ? plan[4] : '', status, verified, until, note]);
    act(email, 'payment', (plan ? plan[0] : '?') + ' ' + amount + ' ' + status, 'billing');
    CacheService.getScriptCache().remove('acc_owner_' + email);
    return { ok: true, status: status };
  });
}
// Add months to each module (from today, or from the current end date when it is still in the future)
function extendModules(email, name, mods, months) {
  var sh = ss_().getSheetByName(SH.users), u = findUser(email), now = new Date(), last = null;
  if (!u) { sh.appendRow(newUserRow(email, { name: name, method: '', note: 'dibuat dari pembayaran' })); u = findUser(email); }
  mods.forEach(function (m) {
    var col = U[m + '_sampai'], cur = asDate(u.v[col]), start = cur && cur.getTime() > now.getTime() ? new Date(cur.getTime()) : new Date(now.getTime());
    var until = new Date(start.getTime()); until.setMonth(until.getMonth() + months);
    sh.getRange(u.row, col + 1).setValue(until); u.v[col] = until; last = until;
  });
  return last;
}
// Add days to each module (Ajak Teman bonus); same rule as extendModules
function extendDays(email, mods, days) {
  var sh = ss_().getSheetByName(SH.users), u = findUser(email), now = new Date(), last = null;
  if (!u) return null;
  mods.forEach(function (m) {
    var col = U[m + '_sampai'], cur = asDate(u.v[col]), start = cur && cur.getTime() > now.getTime() ? cur.getTime() : now.getTime();
    var until = new Date(start + days * 864e5);
    sh.getRange(u.row, col + 1).setValue(until); u.v[col] = until; last = until;
  });
  CacheService.getScriptCache().remove('acc_owner_' + email);
  return last;
}

// ------------------------------------------------------------------------------------------- Ajak Teman (referral)
// Every user gets a code (created the first time they open Ajak Teman). A friend who signs up through <site>/?ref=<code>
// is linked to the referrer. For 12 months (ref_bulan) every paid transaction of the friend earns the referrer either
//   uang: 5% (ref_persen) of the amount paid, added to a balance that can be withdrawn from Rp100.000 (ref_min_tarik), or
//   masa: extra days on the modules the friend bought, 10% of the plan length (ref_hari_persen), at least 3 days (ref_hari_min).
// The referrer picks uang or masa in the Member Area; the choice applies to transactions from then on.
// Withdrawals are requested in the Member Area and paid by hand by an admin, who marks them in the web admin page.
var REF_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function refOn() { return /^(ya|yes|1|true)$/i.test(setting('ref_aktif')); }
function refNum(key) { return Number(setting(key)) || 0; }
function cleanCode(c) { return String(c || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12); }
function findByCode(code) {
  code = cleanCode(code); if (code.length < 4) return null;
  var sh = ss_().getSheetByName(SH.users), col = U.kode_referal + 1;
  var f = sh.getRange(1, col, Math.max(1, sh.getLastRow()), 1).createTextFinder(code).matchEntireCell(true).matchCase(false).findNext();
  if (!f || f.getRow() < 2) return null;
  return { row: f.getRow(), v: sh.getRange(f.getRow(), 1, 1, USER_COLS.length).getValues()[0] };
}
function ensureCode(u) {
  var have = cleanCode(u.v[U.kode_referal]); if (have) return have;
  for (var t = 0; t < 30; t++) {
    var c = ''; for (var i = 0; i < 7; i++) c += REF_ALPHA.charAt(Math.floor(Math.random() * REF_ALPHA.length));
    if (!findByCode(c)) { setCells(u.row, { kode_referal: c }); u.v[U.kode_referal] = c; return c; }
  }
  throw new Error('CODE_RETRY');
}
function hasPayments(email) {
  var ps = ss_().getSheetByName(SH.pay);
  return !!ps.getRange('C:C').createTextFinder(email).matchEntireCell(true).matchCase(false).findNext();
}
// Links a new account (no sign-in yet, no payment yet, no referrer yet) to the owner of the code. Self-referral is ignored.
function attachReferral(u, code) {
  if (!refOn() || !u || u.v[U.diajak_oleh] || Number(u.v[U.jumlah_masuk] || 0) > 0) return false;
  var email = String(u.v[U.email]).toLowerCase(), r = findByCode(code);
  if (!r) return false;
  var by = String(r.v[U.email]).toLowerCase();
  if (by === email || String(r.v[U.status]) === 'diblokir' || hasPayments(email)) return false;
  setCells(u.row, { diajak_oleh: by, diajak_tgl: new Date() }); u.v[U.diajak_oleh] = by;
  act(email, 'referral_join', cleanCode(code), 'portal');
  return true;
}
function refDays(months) { return Math.max(refNum('ref_hari_min'), Math.round((Number(months) || 1) * 30 * refNum('ref_hari_persen') / 100)); }
// Called from the Mayar webhook for every applied payment. Returns a note for the payment row ('' when nothing to do).
function creditReferral(email, trxId, plan, amount, mods) {
  if (!refOn() || !plan || !(amount > 0)) return '';
  var u = findUser(email); if (!u) return '';
  var by = String(u.v[U.diajak_oleh] || '').toLowerCase(), since = asDate(u.v[U.diajak_tgl]);
  if (!by || by === email) return '';
  var end = since ? new Date(since.getTime()) : null; if (end) end.setMonth(end.getMonth() + refNum('ref_bulan'));
  if (!end || end.getTime() < Date.now()) return 'referal: lewat ' + refNum('ref_bulan') + ' bulan';
  var r = findUser(by); if (!r || String(r.v[U.status]) === 'diblokir') return '';
  var kind = String(r.v[U.hadiah_referal] || '') === 'uang' ? 'uang' : 'masa', komisi = 0, hari = 0;
  if (kind === 'uang') komisi = Math.floor(amount * refNum('ref_persen') / 100);
  else { hari = refDays(plan[4]); extendDays(by, mods, hari); }
  ss_().getSheetByName(SH.ref).appendRow([new Date(), trxId, by, email, plan[0], amount, kind, komisi, hari, mods.join('+'), 'masuk', '']);
  act(by, 'referral_reward', kind === 'uang' ? 'Rp' + komisi : hari + ' hari ' + mods.join('+'), 'billing');
  return 'referal ' + by + ': ' + (kind === 'uang' ? 'Rp' + komisi : hari + ' hari');
}
function planNames() {
  var sh = ss_().getSheetByName(SH.plans), last = sh.getLastRow(), m = {};
  if (last > 1) sh.getRange(2, 1, last - 1, 2).getValues().forEach(function (r) { m[String(r[0])] = String(r[1] || r[0]); });
  return m;
}
function refRows() { var sh = ss_().getSheetByName(SH.ref), last = sh.getLastRow(); return last > 1 ? sh.getRange(2, 1, last - 1, REF_COLS.length).getValues() : []; }
function wdRows() { var sh = ss_().getSheetByName(SH.wd), last = sh.getLastRow(); return last > 1 ? sh.getRange(2, 1, last - 1, WD_COLS.length).getValues() : []; }
function maskEmail(e) { e = String(e || ''); var at = e.indexOf('@'); if (at < 1) return e; var n = e.slice(0, at); return n.charAt(0) + (n.length > 2 ? '***' + n.charAt(n.length - 1) : '***') + e.slice(at); }
function wdOut(r, full) {
  var o = { id: String(r[0]), time: iso(r[1]), amount: Number(r[4]) || 0, method: String(r[5]), provider: String(r[6]), number: String(r[7]).replace(/^'/, ''), holder: String(r[8]),
    status: String(r[9]), done: iso(r[10]), note: String(r[12] || '') };
  if (full) { o.email = String(r[2]); o.name = String(r[3]); o.by = String(r[11]); }
  return o;
}
function balanceOf(email, refs, wds) {
  var earned = 0, out = 0;
  refs.forEach(function (r) { if (String(r[2]).toLowerCase() === email && String(r[6]) === 'uang' && String(r[10]) === 'masuk') earned += Number(r[7]) || 0; });
  wds.forEach(function (w) { if (String(w[2]).toLowerCase() === email && /^(menunggu|ditransfer)$/.test(String(w[9]))) out += Number(w[4]) || 0; });
  return { earned: earned, withdrawn: out, balance: Math.max(0, earned - out) };
}
function refRules() {
  return { active: refOn(), percent: refNum('ref_persen'), minWithdraw: refNum('ref_min_tarik'), months: refNum('ref_bulan'), daysPercent: refNum('ref_hari_persen'), daysMin: refNum('ref_hari_min') };
}
function referralInfo(body) {
  var x = sessionUser(body.session), email = x.email;
  var code = withLock(function () { return ensureCode(findUser(email)); });
  var u = findUser(email), refs = refRows(), wds = wdRows(), us = ss_().getSheetByName(SH.users), last = us.getLastRow(), friends = 0, items = [];
  if (last > 1) us.getRange(2, U.diajak_oleh + 1, last - 1, 1).getValues().forEach(function (r) { if (String(r[0]).toLowerCase() === email) friends++; });
  var days = 0, trx = 0, pn = planNames();
  refs.forEach(function (r) {
    if (String(r[2]).toLowerCase() !== email) return;
    trx++; days += String(r[6]) === 'masa' && String(r[10]) === 'masuk' ? Number(r[8]) || 0 : 0;
    items.push({ time: iso(r[0]), friend: maskEmail(r[3]), plan: pn[String(r[4])] || String(r[4]), amount: Number(r[5]) || 0, kind: String(r[6]), commission: Number(r[7]) || 0, days: Number(r[8]) || 0, modules: String(r[9]), status: String(r[10]) });
  });
  var mine = wds.filter(function (w) { return String(w[2]).toLowerCase() === email; }).map(function (w) { return wdOut(w); });
  var bal = balanceOf(email, refs, wds);
  return { ok: true, code: code, choice: String(u.v[U.hadiah_referal] || '') === 'uang' ? 'uang' : 'masa', friends: friends, transactions: trx, days: days,
    earned: bal.earned, withdrawn: bal.withdrawn, balance: bal.balance, items: items.reverse().slice(0, 300), withdrawals: mine.reverse(),
    pending: mine.some(function (w) { return w.status === 'menunggu'; }), rules: refRules() };
}
function referralChoice(body) {
  var x = sessionUser(body.session), c = String(body.choice) === 'uang' ? 'uang' : 'masa';
  withLock(function () { setCells(x.u.row, { hadiah_referal: c }); act(x.email, 'referral_choice', c, 'portal'); });
  return { ok: true, choice: c };
}
var WD_METHODS = { bank: 1, ewallet: 1 };
function withdrawRequest(body) {
  var x = sessionUser(body.session), email = x.email;
  var method = String(body.method || ''), provider = String(body.provider || '').trim().slice(0, 40), number = String(body.number || '').replace(/[^\d]/g, '').slice(0, 30), holder = String(body.holder || '').trim().slice(0, 80);
  if (!WD_METHODS[method] || !provider || number.length < 6 || !holder) throw new Error('WITHDRAW_DATA');
  if (tooManyTries('wd_' + email, 10)) throw new Error('RATE_LIMIT');
  var res = withLock(function () {
    var wds = wdRows(), refs = refRows(), bal = balanceOf(email, refs, wds), min = refNum('ref_min_tarik');
    if (wds.some(function (w) { return String(w[2]).toLowerCase() === email && String(w[9]) === 'menunggu'; })) throw new Error('WITHDRAW_PENDING');
    var amount = Math.floor(Number(body.amount) || bal.balance);
    if (bal.balance < min || amount < min) throw new Error('WITHDRAW_MIN');
    if (amount > bal.balance) throw new Error('WITHDRAW_BALANCE');
    var dt = new Date(), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
    var id = 'WD' + String(dt.getFullYear()).slice(2) + p2(dt.getMonth() + 1) + p2(dt.getDate()) + Math.random().toString(36).slice(2, 6).toUpperCase();
    ss_().getSheetByName(SH.wd).appendRow([id, new Date(), email, String(x.u.v[U.nama] || ''), amount, method, provider, "'" + number, holder, 'menunggu', '', '', '']);
    act(email, 'withdraw_request', id + ' Rp' + amount, 'billing');
    return { id: id, amount: amount };
  });
  try {
    String(ADMIN_EMAILS || '').split(/[\s,;]+/).filter(Boolean).forEach(function (a) {
      sendMail(a, 'Penarikan Ajak Teman ' + res.id + ': Rp' + res.amount, 'Permintaan penarikan baru dari ' + email + '.\n\nJumlah: <b>Rp' + res.amount + '</b>\nTujuan: ' + (method === 'bank' ? 'Bank ' : 'E-wallet ') + provider + ' ' + number + ' a.n. ' + holder +
        '\n\nTransfer manual, lalu tandai "sudah ditransfer" di ' + (APP_URL ? APP_URL + '#/akun/admin' : 'Area Member > Admin') + '.');
    });
  } catch (x2) { /* mail quota */ }
  return { ok: true, id: res.id, amount: res.amount };
}
function withdrawCancel(body) {
  var x = sessionUser(body.session), id = String(body.id || '');
  return withLock(function () {
    var sh = ss_().getSheetByName(SH.wd), rows = wdRows();
    for (var i = 0; i < rows.length; i++) if (String(rows[i][0]) === id && String(rows[i][2]).toLowerCase() === x.email) {
      if (String(rows[i][9]) !== 'menunggu') throw new Error('WITHDRAW_DONE');
      sh.getRange(i + 2, 10, 1, 4).setValues([['dibatalkan', new Date(), x.email, 'dibatalkan pengguna']]);
      act(x.email, 'withdraw_cancel', id, 'billing');
      return { ok: true };
    }
    throw new Error('NOT_FOUND');
  });
}
function adminOnly(body) { var x = sessionUser(body.session); if (!isAdmin(x.email)) throw new Error('FORBIDDEN'); return x; }
function adminReferral(body) {
  adminOnly(body);
  var refs = refRows(), wds = wdRows(), by = {}, tot = { money: 0, days: 0, trx: refs.length, paid: 0, pendingCount: 0, pendingSum: 0, friends: 0, referrers: 0 };
  refs.forEach(function (r) {
    var e = String(r[2]).toLowerCase(), o = by[e] || (by[e] = { email: e, trx: 0, money: 0, days: 0, sales: 0, friends: 0 });
    o.trx++; o.sales += Number(r[5]) || 0;
    if (String(r[10]) !== 'masuk') return;
    if (String(r[6]) === 'uang') { o.money += Number(r[7]) || 0; tot.money += Number(r[7]) || 0; } else { o.days += Number(r[8]) || 0; tot.days += Number(r[8]) || 0; }
  });
  var us = ss_().getSheetByName(SH.users), last = us.getLastRow();
  if (last > 1) us.getRange(2, U.diajak_oleh + 1, last - 1, 1).getValues().forEach(function (r) {
    var e = String(r[0]).toLowerCase(); if (!e) return; tot.friends++;
    (by[e] || (by[e] = { email: e, trx: 0, money: 0, days: 0, sales: 0, friends: 0 })).friends++;
  });
  wds.forEach(function (w) { var st = String(w[9]); if (st === 'ditransfer') tot.paid += Number(w[4]) || 0; if (st === 'menunggu') { tot.pendingCount++; tot.pendingSum += Number(w[4]) || 0; } });
  var list = Object.keys(by).map(function (k) { var o = by[k]; o.balance = balanceOf(k, refs, wds).balance; return o; });
  tot.referrers = list.length;
  list.sort(function (a, b) { return (b.sales - a.sales) || (b.friends - a.friends); });
  var wl = wds.map(function (w) { return wdOut(w, true); }).reverse();
  wl.sort(function (a, b) { return (a.status === 'menunggu' ? 0 : 1) - (b.status === 'menunggu' ? 0 : 1); });
  var pn = planNames();
  var recent = refs.slice(-200).reverse().map(function (r) { return { time: iso(r[0]), trx: String(r[1]), referrer: String(r[2]), friend: String(r[3]), plan: pn[String(r[4])] || String(r[4]), amount: Number(r[5]) || 0, kind: String(r[6]), commission: Number(r[7]) || 0, days: Number(r[8]) || 0, status: String(r[10]) }; });
  return { ok: true, totals: tot, referrers: list.slice(0, 200), withdrawals: wl.slice(0, 500), recent: recent, rules: refRules() };
}
function adminWithdrawal(body) {
  var x = adminOnly(body), id = String(body.id || ''), st = String(body.status || ''), note = String(body.note || '').trim().slice(0, 200);
  if (!/^(ditransfer|ditolak)$/.test(st)) throw new Error('BAD_STATUS');
  if (st === 'ditolak' && !note) throw new Error('NOTE_REQUIRED');
  var w = withLock(function () {
    var sh = ss_().getSheetByName(SH.wd), rows = wdRows();
    for (var i = 0; i < rows.length; i++) if (String(rows[i][0]) === id) {
      if (String(rows[i][9]) !== 'menunggu') throw new Error('WITHDRAW_DONE');
      sh.getRange(i + 2, 10, 1, 4).setValues([[st, new Date(), x.email, note]]);
      act(String(rows[i][2]), 'withdraw_' + st, id + (note ? ' ' + note : ''), 'billing');
      return rows[i];
    }
    throw new Error('NOT_FOUND');
  });
  try {
    sendMail(String(w[2]), st === 'ditransfer' ? 'Penarikan Ajak Teman sudah ditransfer' : 'Penarikan Ajak Teman tidak dapat diproses',
      'Halo' + (w[3] ? ' ' + w[3] : '') + ',\n\n' + (st === 'ditransfer'
        ? 'Penarikan bonus Ajak Teman Anda (' + id + ') sebesar <b>Rp' + w[4] + '</b> sudah ditransfer ke ' + w[6] + ' ' + String(w[7]).replace(/^'/, '') + ' a.n. ' + w[8] + '.'
        : 'Penarikan bonus Ajak Teman Anda (' + id + ') sebesar Rp' + w[4] + ' tidak dapat diproses. Saldo dikembalikan ke akun Anda.') +
      (note ? '\nCatatan admin: ' + note : '') + '\n\nRincian ada di Area Member > Ajak Teman.');
  } catch (x2) { /* mail quota */ }
  return { ok: true };
}

// ------------------------------------------------------------------------------------------- Langganan Institusi
// A lembaga (institution) buys packs of seats (lembaga_paket: kuota + mulai..sampai). The seats active right now are the sum of
// the packs running now. Members (lembaga_anggota) get All-in while their place in the list (by date added) is within the seats.
// Seats are given by e-mail (managers), by a redeem code, or automatically to accounts of the institution's e-mail domain.
// Personal subscriptions are never changed: access runs until the later of the personal and the institution date.
var PUBLIC_DOMAINS = /^(gmail|googlemail|yahoo|ymail|rocketmail|outlook|hotmail|live|msn|icloud|me|mac|aol|proton|protonmail|pm|gmx|mail|zoho|yandex|tutanota)\.[a-z.]+$/i;
var ORG_MEMO = null;
function orgData() {
  if (ORG_MEMO) return ORG_MEMO;
  function rows(name, cols) { var sh = ss_().getSheetByName(name); if (!sh) return []; var last = sh.getLastRow(); return last > 1 ? sh.getRange(2, 1, last - 1, cols.length).getValues().map(function (r, i) { return { row: i + 2, v: r }; }) : []; }
  ORG_MEMO = { orgs: rows(SH.org, ORG_COLS), packs: rows(SH.orgPack, ORGP_COLS), mems: rows(SH.orgMem, ORGM_COLS) };
  return ORG_MEMO;
}
function orgReset() { ORG_MEMO = null; }
function orgById(id) { id = String(id || ''); var o = orgData().orgs.filter(function (r) { return String(r.v[0]) === id; }); return o[0] || null; }
function orgManagersOf(o) { return String(o.v[3] || '').toLowerCase().split(/[\s,;]+/).filter(Boolean); }
function isOrgManager(o, email) { return orgManagersOf(o).indexOf(String(email).toLowerCase()) >= 0 || String(o.v[2]).toLowerCase() === String(email).toLowerCase(); }
function orgActive(o) { return String(o.v[10] || 'aktif') !== 'nonaktif'; }
function orgPacksOf(id) { return orgData().packs.filter(function (r) { return String(r.v[0]) === String(id); }); }
function seatsAt(packs, t) { var n = 0; packs.forEach(function (p) { var a = asDate(p.v[4]), b = asDate(p.v[5]); if (a && b && a.getTime() <= t && t < b.getTime()) n += Number(p.v[3]) || 0; }); return n; }
function orgUntil(packs) { var m = 0; packs.forEach(function (p) { var b = asDate(p.v[5]); if (b && b.getTime() > m) m = b.getTime(); }); return m ? new Date(m) : null; }
function orgLastSeats(packs) { var best = null; packs.forEach(function (p) { var b = asDate(p.v[5]); if (b && (!best || b.getTime() >= asDate(best.v[5]).getTime())) best = p; }); return best ? Number(best.v[3]) || 0 : 0; }
// Seats that can be filled: the seats running now, or the newest pack's seats (so a renewal bought ahead can be filled)
function orgCapacity(packs) { return Math.max(seatsAt(packs, Date.now()), orgLastSeats(packs)); }
function orgMembersOf(id) {
  return orgData().mems.filter(function (r) { return String(r.v[0]) === String(id) && String(r.v[5]) === 'aktif'; })
    .sort(function (a, b) { return (asDate(a.v[4]) || 0) - (asDate(b.v[4]) || 0) || a.row - b.row; });
}
// Until when does the member at position rank (0-based) keep a seat? null when no seat now.
function seatUntil(packs, rank) {
  var now = Date.now();
  if (seatsAt(packs, now) <= rank) return null;
  var cuts = []; packs.forEach(function (p) { [4, 5].forEach(function (i) { var d = asDate(p.v[i]); if (d && d.getTime() > now) cuts.push(d.getTime()); }); });
  cuts.sort(function (a, b) { return a - b; });
  var t = now;
  for (var i = 0; i < cuts.length; i++) { if (seatsAt(packs, cuts[i]) <= rank) return new Date(cuts[i]); t = cuts[i]; }
  return new Date(t);
}
function orgAccessFor(email) {
  if (!email) return null;
  var cache = CacheService.getScriptCache(), hit = cache.get('orgacc_' + email);
  if (hit) { if (hit === '-') return null; var h = JSON.parse(hit); h.until = new Date(h.until); return h; }
  var best = null;
  orgData().mems.forEach(function (m) {
    if (String(m.v[1]).toLowerCase() !== email || String(m.v[5]) !== 'aktif') return;
    var o = orgById(m.v[0]); if (!o || !orgActive(o)) return;
    var list = orgMembersOf(o.v[0]), rank = -1;
    for (var i = 0; i < list.length; i++) if (String(list[i].v[1]).toLowerCase() === email) { rank = i; break; }
    var u = rank < 0 ? null : seatUntil(orgPacksOf(o.v[0]), rank);
    if (u && (!best || u.getTime() > best.until.getTime())) best = { id: String(o.v[0]), name: String(o.v[1]), until: u, modules: MODULES.slice() };
  });
  cache.put('orgacc_' + email, best ? JSON.stringify(best) : '-', 300);
  return best;
}
function orgForget(emails) {
  var c = CacheService.getScriptCache(); orgReset();
  emails.forEach(function (e) { e = String(e).toLowerCase(); c.remove('orgacc_' + e); c.remove('acc_owner_' + e); });
}
function orgForgetAll(id) { orgReset(); orgForget(orgData().mems.filter(function (m) { return String(m.v[0]) === String(id); }).map(function (m) { return m.v[1]; })); }
function newCode(prefix, exists) {
  for (var t = 0; t < 40; t++) {
    var c = prefix; for (var i = 0; i < 6; i++) c += REF_ALPHA.charAt(Math.floor(Math.random() * REF_ALPHA.length));
    if (!exists(c)) return c;
  }
  throw new Error('CODE_RETRY');
}
function orgSetCells(o, obj) { var sh = ss_().getSheetByName(SH.org); Object.keys(obj).forEach(function (k) { var i = ORG_COLS.indexOf(k); sh.getRange(o.row, i + 1).setValue(obj[k]); o.v[i] = obj[k]; }); }
function receiptNo() {
  var props = PropertiesService.getScriptProperties(), n = Number(props.getProperty('ORG_RECEIPT_SEQ') || 0) + 1, d = new Date();
  props.setProperty('ORG_RECEIPT_SEQ', String(n));
  return 'ARS/' + d.getFullYear() + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + ('000' + n).slice(-4);
}
function createOrg(name, owner, note) {
  var id = newCode('L', function (c) { return !!orgById(c); });
  var code = newCode('LBG-', function (c) { return orgData().orgs.some(function (o) { return String(o.v[4]) === c; }); });
  ss_().getSheetByName(SH.org).appendRow([id, String(name || '').slice(0, 120) || 'Lembaga ' + owner, owner, owner, code, 'ya', '', '', '', owner, 'aktif', new Date(), note || '']);
  orgReset();
  return orgById(id);
}
function addPack(o, trxId, planCode, seats, start, months, amount, kind, note) {
  var end = new Date(start.getTime()); end.setMonth(end.getMonth() + months);
  var no = receiptNo();
  ss_().getSheetByName(SH.orgPack).appendRow([o.v[0], trxId, planCode, seats, start, end, amount, kind, new Date(), no, note || '']);
  orgForgetAll(o.v[0]);
  return { end: end, no: no };
}
// Mayar payment for a lembaga plan. Uses the intent set in the dashboard (renew / add seats / new); without one: renew the only
// institution the buyer manages, or create a new one.
function applyOrgPurchase(email, name, plan, trxId, amount) {
  var props = PropertiesService.getScriptProperties(), raw = props.getProperty('orgint_' + email), intent = null;
  try { intent = raw ? JSON.parse(raw) : null; } catch (x) { intent = null; }
  if (intent && (Date.now() - intent.t > 3 * 864e5 || (intent.plan && intent.plan !== String(plan[0])))) intent = null;
  var managed = orgData().orgs.filter(function (o) { return orgActive(o) && isOrgManager(o, email); });
  var o = null, kind = 'baru';
  if (intent && intent.kind !== 'new' && intent.org) { o = orgById(intent.org); if (o && !isOrgManager(o, email)) o = null; kind = intent.kind === 'add' ? 'tambah' : 'perpanjang'; }
  else if (!intent && managed.length === 1) { o = managed[0]; kind = 'perpanjang'; }
  if (!o) { o = createOrg(intent && intent.name || name || '', email, 'dibuat dari pembayaran ' + trxId); kind = 'baru'; }
  if (!findUser(email)) ss_().getSheetByName(SH.users).appendRow(newUserRow(email, { name: name, method: '', note: 'dibuat dari pembayaran lembaga' }));
  var months = Number(plan[4]) || 12, seats = Number(plan[11]) || 0, packs = orgPacksOf(o.v[0]), now = new Date(), start = now;
  if (kind === 'perpanjang') { var u = orgUntil(packs); if (u && u.getTime() > now.getTime()) start = u; }
  var r = addPack(o, trxId, plan[0], seats, start, months, amount, kind, '');
  props.deleteProperty('orgint_' + email);
  act(email, 'org_purchase', o.v[0] + ' ' + kind + ' ' + seats + ' akun', 'billing');
  try {
    sendMail(email, 'Langganan Institusi ARsitu aktif: ' + o.v[1], 'Terima kasih. Pembayaran ' + trxId + ' sudah diterapkan untuk <b>' + o.v[1] + '</b> (' + kind + ', ' + seats + ' akun, sampai ' +
      Utilities.formatDate(r.end, 'Asia/Jakarta', 'd MMM yyyy') + ').\n\nTambahkan anggota, bagikan kode redeem, atau unduh kuitansi di ' + (APP_URL ? APP_URL + '#/akun/lembaga' : 'Area Member > Lembaga') + '.');
  } catch (x) { /* mail quota */ }
  return { until: r.end, note: 'lembaga ' + o.v[0] + ' (' + kind + ', ' + seats + ' akun, kuitansi ' + r.no + ')' };
}
function orgNeedManager(body) {
  var x = sessionUser(body.session), o = orgById(body.org);
  if (!o) throw new Error('NOT_FOUND');
  if (!isOrgManager(o, x.email) && !isAdmin(x.email)) throw new Error('FORBIDDEN');
  return { x: x, o: o };
}
function orgSummary(o) {
  var packs = orgPacksOf(o.v[0]), now = Date.now(), until = orgUntil(packs), used = orgMembersOf(o.v[0]).length;
  return { id: String(o.v[0]), name: String(o.v[1]), owner: String(o.v[2]), seats: seatsAt(packs, now), capacity: orgCapacity(packs), used: used,
    until: iso(until), active: orgActive(o) && !!until && until.getTime() > now, status: String(o.v[10] || 'aktif') };
}
function orgMine(body) {
  var x = sessionUser(body.session), email = x.email, d = orgData();
  var memberOf = d.mems.filter(function (m) { return String(m.v[1]).toLowerCase() === email && String(m.v[5]) === 'aktif'; }).map(function (m) {
    var o = orgById(m.v[0]); if (!o) return null;
    var list = orgMembersOf(o.v[0]), rank = -1; for (var i = 0; i < list.length; i++) if (String(list[i].v[1]).toLowerCase() === email) rank = i;
    var u = rank < 0 ? null : seatUntil(orgPacksOf(o.v[0]), rank);
    return { id: String(o.v[0]), name: String(o.v[1]), how: String(m.v[2]), since: iso(m.v[4]), active: !!u && orgActive(o), until: iso(u) };
  }).filter(Boolean);
  var adm = isAdmin(email), manages = d.orgs.filter(function (o) { return adm || isOrgManager(o, email); }).map(orgSummary);
  return { ok: true, memberOf: memberOf, manages: manages, plans: plans().orgPlans };
}
function orgUsage(emails) {
  var set = {}; emails.forEach(function (e) { set[e] = { m: {}, last: '', n: 0 }; });
  var sh = ss_().getSheetByName(SH.act), last = sh.getLastRow(), since = Date.now() - 30 * 864e5;
  if (last < 2) return set;
  var from = Math.max(2, last - 40000), rows = sh.getRange(from, 1, last - from + 1, 5).getValues();
  rows.forEach(function (r) {
    var e = String(r[1]).toLowerCase(), o = set[e]; if (!o) return;
    var t = asDate(r[0]); if (!t || t.getTime() < since) return;
    var mod = String(r[4] || ''); if (MODULES.indexOf(mod) >= 0) { o.m[mod] = (o.m[mod] || 0) + 1; o.n++; }
    if (!o.last || t.getTime() > new Date(o.last).getTime()) o.last = t.toISOString();
  });
  return set;
}
function orgGet(body) {
  var g = orgNeedManager(body), o = g.o, id = String(o.v[0]), packs = orgPacksOf(id), now = Date.now(), seatsNow = seatsAt(packs, now);
  var list = orgMembersOf(id), emails = list.map(function (m) { return String(m.v[1]).toLowerCase(); }), use = orgUsage(emails);
  var members = list.map(function (m, i) {
    var e = String(m.v[1]).toLowerCase(), u = findUser(e), us = use[e] || { m: {}, n: 0, last: '' };
    return { email: e, name: u ? String(u.v[U.nama] || '') : '', how: String(m.v[2]), by: String(m.v[3]), since: iso(m.v[4]), seat: i < seatsNow,
      registered: !!u && Number(u.v[U.jumlah_masuk] || 0) > 0, lastLogin: u ? iso(u.v[U.terakhir_masuk]) : '', logins: u ? Number(u.v[U.jumlah_masuk] || 0) : 0,
      usage: us.m, actions30: us.n, lastActive: us.last };
  });
  var pk = packs.map(function (p) { return { trx: String(p.v[1]), plan: String(p.v[2]), seats: Number(p.v[3]) || 0, start: iso(p.v[4]), end: iso(p.v[5]), amount: Number(p.v[6]) || 0, kind: String(p.v[7]), time: iso(p.v[8]), receipt: String(p.v[9]), running: asDate(p.v[4]) <= now && now < asDate(p.v[5]) }; }).reverse();
  var res = orgSummary(o);
  res.ok = true; res.managers = orgManagersOf(o); res.code = String(o.v[4]); res.codeOn = /^(ya|yes|1|true)$/i.test(String(o.v[5]));
  res.domains = String(o.v[6] || '').split(/[\s,;]+/).filter(Boolean); res.npwp = String(o.v[7] || ''); res.address = String(o.v[8] || ''); res.billingEmail = String(o.v[9] || '');
  res.members = members; res.packs = pk; res.plans = plans().orgPlans; res.isOwner = String(o.v[2]).toLowerCase() === g.x.email;
  res.seller = { name: setting('penjual_nama'), address: setting('penjual_alamat'), npwp: setting('penjual_npwp'), contact: setting('penjual_kontak') };
  res.bulkMax = Number(setting('lembaga_maks_email_massal')) || 300;
  return res;
}
function orgUpdate(body) {
  var g = orgNeedManager(body), name = String(body.name || '').trim().slice(0, 120);
  if (!name) throw new Error('NAME_EMPTY');
  var bill = normEmail(body.billingEmail || '') || String(g.o.v[9] || '');
  withLock(function () { orgSetCells(g.o, { nama: name, npwp: String(body.npwp || '').trim().slice(0, 40), alamat: String(body.address || '').trim().slice(0, 300), email_tagihan: bill }); act(g.x.email, 'org_update', g.o.v[0], 'billing'); });
  orgForgetAll(g.o.v[0]);
  return { ok: true };
}
function addOrgMember(o, email, how, by) {
  var sh = ss_().getSheetByName(SH.orgMem), d = orgData();
  var ex = d.mems.filter(function (m) { return String(m.v[0]) === String(o.v[0]) && String(m.v[1]).toLowerCase() === email; })[0];
  if (ex && String(ex.v[5]) === 'aktif') return 'ada';
  if (orgMembersOf(o.v[0]).length >= orgCapacity(orgPacksOf(o.v[0]))) return 'penuh';
  if (ex) { sh.getRange(ex.row, 3, 1, 4).setValues([[how, by, new Date(), 'aktif']]); }
  else sh.appendRow([o.v[0], email, how, by, new Date(), 'aktif']);
  orgReset(); orgForget([email]);
  return 'ok';
}
function orgMembersAdd(body) {
  var g = orgNeedManager(body), max = Number(setting('lembaga_maks_email_massal')) || 300;
  var raw = Array.isArray(body.emails) ? body.emails : String(body.emails || '').split(/[\s,;]+/), seen = {}, list = [], bad = [];
  raw.forEach(function (e) { var n = normEmail(e); if (!String(e || '').trim()) return; if (!n) { bad.push(String(e).slice(0, 80)); return; } if (!seen[n]) { seen[n] = 1; list.push(n); } });
  if (!list.length && !bad.length) throw new Error('EMAIL_INVALID');
  if (list.length > max) throw new Error('TOO_MANY');
  var res = withLock(function () {
    var r = { added: [], exists: [], full: [], invalid: bad };
    list.forEach(function (e) { var st = addOrgMember(g.o, e, 'email', g.x.email); (st === 'ok' ? r.added : st === 'ada' ? r.exists : r.full).push(e); });
    if (r.added.length) act(g.x.email, 'org_members', g.o.v[0] + ' +' + r.added.length, 'billing');
    return r;
  });
  if (body.notify !== false) res.added.slice(0, 100).forEach(function (e) {
    try {
      sendMail(e, 'Anda mendapat akses ARsitu dari ' + g.o.v[1], 'Halo,\n\n<b>' + g.o.v[1] + '</b> memberi Anda akses ARsitu All-in (Collect, Stats, Q, Meta) melalui Langganan Institusi.\n\nMasuk atau daftar di ' +
        (APP_URL || 'ARsitu') + ' dengan email ini (' + e + '). Pengelola lembaga dapat melihat nama, waktu masuk terakhir, dan jumlah aktivitas per modul Anda. Anda dapat keluar dari lembaga kapan saja di Area Member > Lembaga.');
    } catch (x) { /* mail quota */ }
  });
  return { ok: true, added: res.added, exists: res.exists, full: res.full, invalid: res.invalid };
}
function orgMemberRemove(body) {
  var g = orgNeedManager(body), email = normEmail(body.email);
  if (!email) throw new Error('EMAIL_INVALID');
  withLock(function () {
    var m = orgData().mems.filter(function (r) { return String(r.v[0]) === String(g.o.v[0]) && String(r.v[1]).toLowerCase() === email && String(r.v[5]) === 'aktif'; })[0];
    if (!m) throw new Error('NOT_FOUND');
    ss_().getSheetByName(SH.orgMem).getRange(m.row, 6).setValue('dihapus');
    act(g.x.email, 'org_members', g.o.v[0] + ' -' + email, 'billing');
  });
  orgForgetAll(g.o.v[0]);
  return { ok: true };
}
function orgManagers(body) {
  var g = orgNeedManager(body), email = normEmail(body.email), owner = String(g.o.v[2]).toLowerCase();
  if (!email) throw new Error('EMAIL_INVALID');
  var list = orgManagersOf(g.o);
  if (body.op === 'remove') { if (email === owner) throw new Error('OWNER'); list = list.filter(function (e) { return e !== email; }); }
  else { if (list.indexOf(email) < 0) list.push(email); if (list.length > 10) throw new Error('TOO_MANY'); }
  withLock(function () { orgSetCells(g.o, { pengelola: list.join(', ') }); act(g.x.email, 'org_managers', g.o.v[0] + ' ' + (body.op === 'remove' ? '-' : '+') + email, 'billing'); });
  if (body.op !== 'remove') { try { sendMail(email, 'Anda menjadi pengelola ' + g.o.v[1] + ' di ARsitu', 'Halo,\n\n' + g.x.email + ' menambahkan Anda sebagai pengelola Langganan Institusi <b>' + g.o.v[1] + '</b>. Kelola anggota di ' + (APP_URL ? APP_URL + '#/akun/lembaga' : 'Area Member > Lembaga') + '.'); } catch (x) { /* quota */ } }
  return { ok: true, managers: list };
}
function orgCode(body) {
  var g = orgNeedManager(body), op = String(body.op || '');
  return withLock(function () {
    if (op === 'regen') orgSetCells(g.o, { kode_redeem: newCode('LBG-', function (c) { return orgData().orgs.some(function (o) { return String(o.v[4]) === c; }); }), kode_aktif: 'ya' });
    else if (op === 'on' || op === 'off') orgSetCells(g.o, { kode_aktif: op === 'on' ? 'ya' : 'tidak' });
    else throw new Error('BAD_STATUS');
    act(g.x.email, 'org_code', g.o.v[0] + ' ' + op, 'billing');
    return { ok: true, code: String(g.o.v[4]), codeOn: String(g.o.v[5]) === 'ya' };
  });
}
// A domain may be set only when a manager has an e-mail on that domain (the admin may set any); public mail domains are refused
function orgDomains(body) {
  var g = orgNeedManager(body), list = (Array.isArray(body.domains) ? body.domains : String(body.domains || '').split(/[\s,;]+/))
    .map(function (d) { return String(d || '').trim().toLowerCase().replace(/^@/, ''); }).filter(Boolean);
  var mine = orgManagersOf(g.o).concat([String(g.o.v[2]).toLowerCase()]).map(function (e) { return e.split('@')[1]; }), admin = isAdmin(g.x.email);
  list.forEach(function (d) {
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) throw new Error('DOMAIN_INVALID');
    if (PUBLIC_DOMAINS.test(d)) throw new Error('DOMAIN_PUBLIC');
    if (!admin && !mine.some(function (m) { return m === d || (m && m.slice(-d.length - 1) === '.' + d); })) throw new Error('DOMAIN_NOT_YOURS');
  });
  if (list.length > 5) throw new Error('TOO_MANY');
  withLock(function () { orgSetCells(g.o, { domain: list.join(', ') }); act(g.x.email, 'org_domain', g.o.v[0] + ' ' + list.join(','), 'billing'); });
  return { ok: true, domains: list };
}
function domainOf(email) { return String(email).toLowerCase().split('@')[1] || ''; }
function domainMatch(dom, list) { return list.some(function (d) { return dom === d || dom.slice(-d.length - 1) === '.' + d; }); }
// Join the first institution whose domain matches and that still has a free seat (only when not already in one)
function orgDomainJoin(email, locked) {
  var dom = domainOf(email); if (!dom || PUBLIC_DOMAINS.test(dom)) return false;
  var d = orgData();
  var cands = d.orgs.filter(function (o) { return orgActive(o) && o.v[6] && domainMatch(dom, String(o.v[6]).toLowerCase().split(/[\s,;]+/).filter(Boolean)); });
  if (!cands.length) return false;
  if (d.mems.some(function (m) { return String(m.v[1]).toLowerCase() === email && String(m.v[5]) === 'aktif'; })) return false;
  if (d.mems.some(function (m) { return String(m.v[1]).toLowerCase() === email && String(m.v[2]) === 'domain' && String(m.v[5]) !== 'aktif'; })) return false;  // left or removed before
  function run() {
    for (var i = 0; i < cands.length; i++) {
      if (seatsAt(orgPacksOf(cands[i].v[0]), Date.now()) <= orgMembersOf(cands[i].v[0]).length) continue;
      if (addOrgMember(cands[i], email, 'domain', 'domain') === 'ok') { act(email, 'org_join', cands[i].v[0] + ' domain', 'billing'); return true; }
    }
    return false;
  }
  return locked ? run() : withLock(function () { orgReset(); return run(); });
}
function orgIntent(body) {
  var x = sessionUser(body.session), kind = String(body.kind || 'new'), plan = String(body.plan || '');
  if (!/^(new|renew|add)$/.test(kind)) throw new Error('BAD_STATUS');
  var p = plans().orgPlans.filter(function (q) { return q.code === plan; })[0];
  if (!p) throw new Error('NOT_FOUND');
  if (kind !== 'new') { var o = orgById(body.org); if (!o || !isOrgManager(o, x.email)) throw new Error('FORBIDDEN'); }
  PropertiesService.getScriptProperties().setProperty('orgint_' + x.email, JSON.stringify({ kind: kind, org: String(body.org || ''), plan: plan, name: String(body.name || '').slice(0, 120), t: Date.now() }));
  act(x.email, 'org_intent', kind + ' ' + plan + ' ' + (body.org || ''), 'billing');
  return { ok: true, link: p.link };
}
function orgRedeem(body) {
  var x = sessionUser(body.session), code = String(body.code || '').trim().toUpperCase();
  if (tooManyTries('orgcode_' + x.email, 10)) throw new Error('RATE_LIMIT');
  var o = orgData().orgs.filter(function (r) { return String(r.v[4]).toUpperCase() === code; })[0];
  if (!o || !/^(ya|yes|1|true)$/i.test(String(o.v[5])) || !orgActive(o)) throw new Error('CODE_INVALID');
  var st = withLock(function () {
    if (seatsAt(orgPacksOf(o.v[0]), Date.now()) <= orgMembersOf(o.v[0]).length) return 'penuh';
    var r = addOrgMember(o, x.email, 'kode', 'kode');
    if (r === 'ok') act(x.email, 'org_join', o.v[0] + ' kode', 'billing');
    return r;
  });
  if (st === 'penuh') throw new Error('ORG_FULL');
  return { ok: true, org: String(o.v[1]), already: st === 'ada', user: userOut(findUser(x.email).v, body.app) };
}
function orgLeave(body) {
  var x = sessionUser(body.session);
  withLock(function () {
    var m = orgData().mems.filter(function (r) { return String(r.v[0]) === String(body.org) && String(r.v[1]).toLowerCase() === x.email && String(r.v[5]) === 'aktif'; })[0];
    if (!m) throw new Error('NOT_FOUND');
    ss_().getSheetByName(SH.orgMem).getRange(m.row, 6).setValue('keluar');
    act(x.email, 'org_leave', String(body.org), 'billing');
  });
  orgForgetAll(body.org);
  return { ok: true };
}
function orgQuote(body) {
  var x = sessionUser(body.session), n = Math.floor(Number(body.seats) || 0), org = String(body.org || '').trim().slice(0, 120);
  if (!org || n < 1) throw new Error('QUOTE_DATA');
  if (tooManyTries('quote_' + x.email, 5)) throw new Error('RATE_LIMIT');
  withLock(function () {
    ss_().getSheetByName(SH.quote).appendRow([new Date(), x.email, String(body.name || x.u.v[U.nama] || '').slice(0, 80), org, n, String(body.months || '12').slice(0, 10), "'" + String(body.phone || '').replace(/[^\d+ -]/g, '').slice(0, 20), String(body.message || '').slice(0, 1000), 'baru', '']);
    act(x.email, 'org_quote', org + ' ' + n, 'billing');
  });
  try {
    String(ADMIN_EMAILS || '').split(/[\s,;]+/).filter(Boolean).forEach(function (a) {
      sendMail(a, 'Permintaan penawaran lembaga: ' + org + ' (' + n + ' akun)', 'Dari: ' + x.email + (body.phone ? ' / ' + body.phone : '') + '\nLembaga: <b>' + org + '</b>\nJumlah akun: ' + n + '\nDurasi: ' + (body.months || 12) + ' bulan\n\n' + String(body.message || '') +
        '\n\nBuat lembaganya di ' + (APP_URL ? APP_URL + '#/akun/admin' : 'Area Member > Admin') + ' setelah pembayaran diterima.');
    });
    sendMail(x.email, 'Permintaan penawaran ARsitu diterima', 'Terima kasih. Permintaan penawaran untuk <b>' + org + '</b> (' + n + ' akun) sudah kami terima. Tim ARsitu akan menghubungi Anda melalui email ini.');
  } catch (x2) { /* quota */ }
  return { ok: true };
}
function adminOrgs(body) {
  adminOnly(body);
  var d = orgData(), orgs = d.orgs.map(function (o) { var s = orgSummary(o); s.managers = orgManagersOf(o); s.code = String(o.v[4]); s.domains = String(o.v[6] || ''); s.packs = orgPacksOf(o.v[0]).length; return s; }).reverse();
  var sh = ss_().getSheetByName(SH.quote), last = sh.getLastRow(), quotes = [];
  if (last > 1) sh.getRange(2, 1, last - 1, QUOTE_COLS.length).getValues().forEach(function (r, i) { quotes.push({ row: i + 2, time: iso(r[0]), email: String(r[1]), name: String(r[2]), org: String(r[3]), seats: Number(r[4]) || 0, months: String(r[5]), phone: String(r[6]).replace(/^'/, ''), message: String(r[7]), status: String(r[8]), note: String(r[9]) }); });
  return { ok: true, orgs: orgs, quotes: quotes.reverse() };
}
// Admin: create an institution (custom quote) or add a pack / change status of an existing one
function adminOrgSave(body) {
  var x = adminOnly(body);
  return withLock(function () {
    var o = body.id ? orgById(body.id) : null;
    if (body.id && !o) throw new Error('NOT_FOUND');
    if (!o) {
      var owner = normEmail(body.owner); if (!owner) throw new Error('EMAIL_INVALID');
      if (!String(body.name || '').trim()) throw new Error('NAME_EMPTY');
      o = createOrg(String(body.name).trim(), owner, 'dibuat admin ' + x.email);
    }
    if (body.status === 'aktif' || body.status === 'nonaktif') orgSetCells(o, { status: body.status });
    var seats = Math.floor(Number(body.seats) || 0), months = Math.floor(Number(body.months) || 0), res = { ok: true, id: String(o.v[0]) };
    if (seats > 0 && months > 0) {
      var start = new Date(), u = orgUntil(orgPacksOf(o.v[0]));
      if (body.after && u && u.getTime() > start.getTime()) start = u;
      var r = addPack(o, String(body.trx || 'MANUAL-' + Date.now()), 'manual', seats, start, months, Math.floor(Number(body.amount) || 0), body.after ? 'perpanjang' : (body.id ? 'tambah' : 'baru'), String(body.note || '').slice(0, 200));
      res.receipt = r.no;
    }
    act(x.email, 'admin_org', o.v[0] + ' ' + seats + 'x' + months, 'billing');
    orgForgetAll(o.v[0]);
    return res;
  });
}
function adminQuote(body) {
  adminOnly(body);
  var row = Math.floor(Number(body.row) || 0), sh = ss_().getSheetByName(SH.quote);
  if (row < 2 || row > sh.getLastRow()) throw new Error('NOT_FOUND');
  sh.getRange(row, 9, 1, 2).setValues([[String(body.status || 'diproses').slice(0, 20), String(body.note || '').slice(0, 200)]]);
  return { ok: true };
}

// Admin helper (run from the editor): beriAkses('nama@gmail.com', 'stats', 1) · modul: collect | stats | q | meta | stats+meta | all
function beriAkses(email, modul, bulan) {
  return withLock(function () {
    var e = String(email).toLowerCase(), mods = modsOfPlan(modul || 'all');
    if (!mods.length) throw new Error('Modul tidak dikenal: ' + modul);
    var u = extendModules(e, '', mods, Number(bulan) || 1);
    act(e, 'payment', 'manual ' + mods.join('+') + ' ' + bulan + ' bulan', 'billing');
    Logger.log(e + ': ' + mods.join('+') + ' aktif sampai ' + u);
    return u;
  });
}
function blokirPengguna(email) { withLock(function () { var u = findUser(String(email).toLowerCase()); if (u) setCells(u.row, { status: 'diblokir', versi_sesi: (Number(u.v[U.versi_sesi]) || 0) + 1 }); }); }
function bukaBlokir(email) { withLock(function () { var u = findUser(String(email).toLowerCase()); if (u) setCells(u.row, { status: 'aktif' }); }); }

function noteHook(p, e, res) {
  try {
    var ev = ''; try { var b = JSON.parse((e && e.postData && e.postData.contents) || '{}'); ev = String(b.event || b.type || ''); } catch (x) { ev = 'BAD_JSON'; }
    PropertiesService.getScriptProperties().setProperty('LAST_HOOK', JSON.stringify({ waktu: new Date().toISOString(), event: ev.slice(0, 40),
      kunci: !!p.key && p.key === PropertiesService.getScriptProperties().getProperty('WEBHOOK_KEY'), hasil: res }).slice(0, 800));
  } catch (x) { /* never block the webhook */ }
}
// Open <URL /exec>?a=mayar&key=<KEY> in a browser to check the webhook setup
function webhookStatus(p) {
  var props = PropertiesService.getScriptProperties(), keyOk = !!p.key && p.key === props.getProperty('WEBHOOK_KEY');
  if (!props.getProperty('WEBHOOK_KEY')) return { ok: false, error: 'SETUP_NEEDED', info: 'Jalankan setup() sekali di editor Apps Script.' };
  if (!keyOk) return { ok: false, error: 'KEY', info: 'Kunci di URL tidak sama dengan WEBHOOK_KEY. Salin ulang URL dari log setup() atau cekWebhook().' };
  var ss = null; try { ss = ss_(); } catch (x) { /* standalone */ }
  var missing = []; if (ss) for (var k in SH) if (!ss.getSheetByName(SH[k])) missing.push(SH[k]);
  var last = null; try { last = JSON.parse(props.getProperty('LAST_HOOK') || 'null'); } catch (x) { /* ignore */ }
  return { ok: !!ss && !missing.length, app: APP_NAME, kunci: 'benar', spreadsheet: ss ? 'terhubung' : 'TIDAK terhubung', lembar_hilang: missing,
    mayar_api_key: props.getProperty('MAYAR_API_KEY') ? 'diisi' : 'kosong', webhook_terakhir: last || 'belum pernah ada webhook yang sampai ke server ini' };
}
// Run from the editor: sends Mayar's test payload to this web app's own URL and logs the answer
function cekWebhook() {
  var props = PropertiesService.getScriptProperties(), key = props.getProperty('WEBHOOK_KEY');
  if (!key) { setup(); key = props.getProperty('WEBHOOK_KEY'); }
  var base = props.getProperty('WEB_APP_URL') || ScriptApp.getService().getUrl();
  if (!base) { Logger.log('Belum ada deployment Aplikasi web. Terapkan > Deployment baru > Aplikasi web dulu.'); return; }
  if (/\/dev$/.test(base)) { Logger.log('Salin URL Aplikasi web (berakhiran /exec) dari Terapkan > Kelola deployment, simpan di Setelan project > Properti skrip sebagai WEB_APP_URL, lalu jalankan cekWebhook() lagi.'); Logger.log('URL webhook = <URL Aplikasi web>?a=mayar&key=' + key); return; }
  var url = base + '?a=mayar&key=' + key;
  Logger.log('URL webhook untuk Mayar: ' + url);
  var test = { event: 'testing', data: { id: '123456789', status: 'SUCCESS', customerEmail: 'example.customer@myr.id', amount: 100000, productId: '11223344', productName: 'Product Example' } };
  var r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', payload: JSON.stringify(test), muteHttpExceptions: true, followRedirects: true });
  var body = String(r.getContentText() || '');
  Logger.log('POST uji: HTTP ' + r.getResponseCode() + ' ' + body.slice(0, 300));
  if (r.getResponseCode() !== 200 || body.indexOf('"ok":true') < 0) { if (/<html/i.test(body)) Logger.log('Jawaban berupa halaman HTML: deployment belum "Siapa saja", URL salah, atau versi deployment lama.'); }
  else Logger.log('Server menjawab dengan benar.');
}

// ------------------------------------------------------------------------------------------- ARsitu Collect & Meta: projects & members
// Only the project registry (name, owner, connector URL, module) and membership (email + role) live here.
// Collect forms, responses, files and tasks, and Meta references, screening decisions, extraction and risk of bias,
// live in the owner's own Google Drive, behind the owner's Konektor Data.
function collectLimits(ownerEmail) {
  var u = findUser(ownerEmail), active = !!(u && modulesOf(u.v).collect.active), k = active ? 'pro' : 'free';
  return { premium: active, projects: Number(setting(k + '_collect_projects')), forms: Number(setting(k + '_collect_forms')), members: Number(setting(k + '_collect_members')) };
}
function metaLimits(ownerEmail) {
  var u = findUser(ownerEmail), active = !!(u && modulesOf(u.v).meta.active), k = active ? 'pro' : 'free';
  return { premium: active, projects: Number(setting(k + '_meta_projects')), records: Number(setting(k + '_meta_records')), members: Number(setting(k + '_meta_members')) };
}
function projModule(v) { return String(v[9] || '') === 'meta' ? 'meta' : 'collect'; }
function appModule(body) { return String(body.app || '') === 'meta' ? 'meta' : 'collect'; }
function limitsFor(mod, ownerEmail) { return mod === 'meta' ? metaLimits(ownerEmail) : collectLimits(ownerEmail); }
function projRows() {
  var sh = ss_().getSheetByName(SH.proj), last = sh.getLastRow();
  return last > 1 ? sh.getRange(2, 1, last - 1, PROJ_COLS.length).getValues().map(function (r, i) { return { row: i + 2, v: r }; }) : [];
}
function memRows() {
  var sh = ss_().getSheetByName(SH.mem), last = sh.getLastRow();
  return last > 1 ? sh.getRange(2, 1, last - 1, MEM_COLS.length).getValues().map(function (r, i) { return { row: i + 2, v: r }; }) : [];
}
function findProject(id) {
  if (!id) return null;
  var sh = ss_().getSheetByName(SH.proj), f = sh.getRange('A:A').createTextFinder(String(id)).matchEntireCell(true).findNext();
  if (!f) return null;
  var row = f.getRow(), v = sh.getRange(row, 1, 1, PROJ_COLS.length).getValues()[0];
  return String(v[7]) === 'dihapus' ? null : { row: row, v: v };
}
function roleIn(p, email) {
  if (String(p.v[1]).toLowerCase() === email) return 'owner';
  var r = null;
  memRows().forEach(function (m) { if (String(m.v[0]) === String(p.v[0]) && String(m.v[1]).toLowerCase() === email) r = String(m.v[2]); });
  return r;
}
function projOut(p, role) {
  return { id: p.v[0], owner: p.v[1], name: p.v[2], description: p.v[3], connector: p.v[4], created: iso(p.v[5]), updated: iso(p.v[6]), role: role,
    publicFill: /^(ya|yes|1|true)$/i.test(String(p.v[8])), module: projModule(p.v) };
}
function listProjects(body) {
  var x = sessionUser(body.session), e = x.email, mine = {}, list = [], mod = appModule(body);
  memRows().forEach(function (m) { if (String(m.v[1]).toLowerCase() === e) mine[m.v[0]] = String(m.v[2]); });
  var counts = {};
  memRows().forEach(function (m) { counts[m.v[0]] = (counts[m.v[0]] || 0) + 1; });
  projRows().forEach(function (p) {
    if (String(p.v[7]) === 'dihapus' || projModule(p.v) !== mod) return;
    var role = String(p.v[1]).toLowerCase() === e ? 'owner' : mine[p.v[0]];
    if (role) { var o = projOut(p, role); o.members = (counts[p.v[0]] || 0) + 1; list.push(o); }
  });
  return { ok: true, projects: list, limits: limitsFor(mod, e) };
}
function createProject(body) {
  var x = sessionUser(body.session), e = x.email, name = String(body.name || '').trim().slice(0, 120), mod = appModule(body);
  if (!name) throw new Error('NAME_EMPTY');
  return withLock(function () {
    var lim = limitsFor(mod, e), own = projRows().filter(function (p) { return String(p.v[1]).toLowerCase() === e && String(p.v[7]) !== 'dihapus' && projModule(p.v) === mod; }).length;
    if (own >= lim.projects) throw new Error('LIMIT_PROJECTS');
    var id = (mod === 'meta' ? 'm' : 'p') + Utilities.getUuid().replace(/-/g, '').slice(0, 12), now = new Date();
    ss_().getSheetByName(SH.proj).appendRow([id, e, name, String(body.description || '').slice(0, 500), '', now, now, 'aktif', 'tidak', mod === 'meta' ? 'meta' : '']);
    act(e, 'project', 'buat ' + name, mod);
    return { ok: true, project: projOut(findProject(id), 'owner') };
  });
}
function updateProject(body) {
  var x = sessionUser(body.session), p = findProject(body.id);
  if (!p) throw new Error('NOT_FOUND');
  if (roleIn(p, x.email) !== 'owner') throw new Error('FORBIDDEN');
  return withLock(function () {
    var sh = ss_().getSheetByName(SH.proj), v = p.v.slice();
    if (body.name !== undefined) v[2] = String(body.name).trim().slice(0, 120) || v[2];
    if (body.description !== undefined) v[3] = String(body.description).slice(0, 500);
    if (body.connector !== undefined) {
      var c = String(body.connector).trim();
      if (c && !/^https:\/\/script\.google(usercontent)?\.com\/.+\/exec$/.test(c) && !/^http:\/\/localhost(:\d+)?\//.test(c)) throw new Error('CONNECTOR_URL');
      v[4] = c;
    }
    if (body.publicFill !== undefined && projModule(v) === 'collect') v[8] = body.publicFill ? 'ya' : 'tidak';
    v[6] = new Date();
    sh.getRange(p.row, 1, 1, PROJ_COLS.length).setValues([v]);
    return { ok: true, project: projOut({ row: p.row, v: v }, 'owner') };
  });
}
function deleteProject(body) {
  var x = sessionUser(body.session), p = findProject(body.id);
  if (!p) throw new Error('NOT_FOUND');
  if (roleIn(p, x.email) !== 'owner') throw new Error('FORBIDDEN');
  return withLock(function () {
    ss_().getSheetByName(SH.proj).getRange(p.row, 8).setValue('dihapus');
    var sh = ss_().getSheetByName(SH.mem);
    memRows().filter(function (m) { return String(m.v[0]) === String(p.v[0]); }).reverse().forEach(function (m) { sh.deleteRow(m.row); });
    act(x.email, 'project', 'hapus ' + p.v[2], projModule(p.v));
    return { ok: true };
  });
}
function listMembers(body) {
  var x = sessionUser(body.session), p = findProject(body.id);
  if (!p) throw new Error('NOT_FOUND');
  var role = roleIn(p, x.email);
  if (!role) throw new Error('FORBIDDEN');
  var emails = {}, list = [{ email: String(p.v[1]).toLowerCase(), role: 'owner' }];
  memRows().forEach(function (m) { if (String(m.v[0]) === String(p.v[0])) list.push({ email: String(m.v[1]).toLowerCase(), role: String(m.v[2]), added: iso(m.v[4]) }); });
  // names and whether the person already has an account (no other personal data)
  var us = ss_().getSheetByName(SH.users), last = us.getLastRow();
  if (last > 1) us.getRange(2, 1, last - 1, 3).getValues().forEach(function (r) { emails[String(r[0]).toLowerCase()] = String(r[2] || ''); });
  list.forEach(function (m) { m.registered = emails.hasOwnProperty(m.email); m.name = emails[m.email] || ''; });
  return { ok: true, members: list, role: role, limits: limitsFor(projModule(p.v), String(p.v[1]).toLowerCase()) };
}
function addMember(body) {
  var x = sessionUser(body.session), p = findProject(body.id), email = normEmail(body.email);
  if (!p) throw new Error('NOT_FOUND');
  var mod = projModule(p.v), role = String(body.role || (mod === 'meta' ? 'reviewer' : 'enumerator'));
  if (roleIn(p, x.email) !== 'owner') throw new Error('FORBIDDEN');
  if (!email) throw new Error('EMAIL_INVALID');
  if (MODULE_ROLES[mod].indexOf(role) < 0) throw new Error('ROLE');
  return withLock(function () {
    if (roleIn(p, email)) throw new Error('MEMBER_EXISTS');
    var lim = limitsFor(mod, String(p.v[1]).toLowerCase()), n = memRows().filter(function (m) { return String(m.v[0]) === String(p.v[0]); }).length;
    if (n >= lim.members) throw new Error('LIMIT_MEMBERS');
    ss_().getSheetByName(SH.mem).appendRow([p.v[0], email, role, x.email, new Date()]);
    act(x.email, 'project', 'tambah anggota ' + email + ' (' + role + ')', mod);
    if (body.notify) {
      var mname = MODULE_NAMES[mod], path = mod === 'meta' ? 'meta/' : 'collect/';
      try {
        sendMail(email, 'Undangan proyek ARsitu: ' + p.v[2], 'Halo,\n\n' + x.email + ' menambahkan Anda ke proyek <b>' + p.v[2] + '</b> di ' + mname + ' sebagai <b>' + role + '</b>.\n' +
          'Masuk dengan email ini (Google atau email + kata sandi) di ' + (APP_URL ? '<a href="' + APP_URL + path + '">' + APP_URL + path + '</a>' : mname) + ' untuk mulai.\n\n' +
          'You have been added to the ' + mname + ' project "' + p.v[2] + '". Sign in with this email address to start.');
      } catch (z) { /* mail quota: the member can still sign in */ }
    }
    return { ok: true };
  });
}
function removeMember(body) {
  var x = sessionUser(body.session), p = findProject(body.id), email = normEmail(body.email);
  if (!p) throw new Error('NOT_FOUND');
  var mine = roleIn(p, x.email);
  if (mine !== 'owner' && email !== x.email) throw new Error('FORBIDDEN');   // members may leave a project themselves
  return withLock(function () {
    var sh = ss_().getSheetByName(SH.mem), done = false;
    memRows().reverse().forEach(function (m) { if (!done && String(m.v[0]) === String(p.v[0]) && String(m.v[1]).toLowerCase() === email) { sh.deleteRow(m.row); done = true; } });
    if (done) act(x.email, 'project', 'hapus anggota ' + email, projModule(p.v));
    CacheService.getScriptCache().remove('acc_' + p.v[0] + '_' + email);
    return { ok: true, removed: done };
  });
}
function setMemberRole(body) {
  var x = sessionUser(body.session), p = findProject(body.id), email = normEmail(body.email), role = String(body.role || '');
  if (!p) throw new Error('NOT_FOUND');
  if (roleIn(p, x.email) !== 'owner') throw new Error('FORBIDDEN');
  if (MODULE_ROLES[projModule(p.v)].indexOf(role) < 0) throw new Error('ROLE');
  return withLock(function () {
    var sh = ss_().getSheetByName(SH.mem), done = false;
    memRows().forEach(function (m) { if (String(m.v[0]) === String(p.v[0]) && String(m.v[1]).toLowerCase() === email) { sh.getRange(m.row, 3).setValue(role); done = true; } });
    CacheService.getScriptCache().remove('acc_' + p.v[0] + '_' + email);
    return { ok: done };
  });
}
// Public form links: only the project name, the connector URL and whether public filling is on
function publicProject(body) {
  var p = findProject(body.id);
  if (!p || projModule(p.v) !== 'collect') return { ok: false, error: 'NOT_FOUND' };
  var pub = /^(ya|yes|1|true)$/i.test(String(p.v[8]));
  return { ok: true, id: p.v[0], name: p.v[2], connector: pub ? p.v[4] : '', publicFill: pub };
}
// Called by a Konektor Data (server to server): who is this session, and what may it do in this project?
function access(body) {
  var p = findProject(body.project);
  if (!p) return { ok: false, error: 'NOT_FOUND' };
  var owner = String(p.v[1]).toLowerCase(), mod = projModule(p.v), lim = limitsFor(mod, owner);
  var res = { ok: true, project: p.v[0], name: p.v[2], owner: owner, module: mod, publicFill: mod === 'collect' && /^(ya|yes|1|true)$/i.test(String(p.v[8])), limits: lim, connector: p.v[4] };
  if (!body.session) { res.email = ''; res.role = null; return res; }
  var x = sessionUser(body.session);
  res.email = x.email; res.name = String(x.u.v[U.nama] || ''); res.role = roleIn(p, x.email);
  return res;
}

// ------------------------------------------------------------------------------------------- public counters
function record(p) {
  var type = String(p.type || '');
  if (!TYPES[type]) return { ok: false, error: 'type' };
  var vid = clean(p.vid, /^[a-z0-9]{8,40}$/, 40), ch = clean(p.ch, /^[A-Za-z0-9_.-]*$/, 30);
  var lang = p.lang === 'en' ? 'en' : 'id', ver = clean(p.v, /^[0-9.]+$/, 12), mod = clean(p.app || p.src, /^[a-z]{1,10}$/, 10);
  var cache = CacheService.getScriptCache(), ck = 'r_' + (vid || 'anon'), n = Number(cache.get(ck) || 0);
  if (n >= 40) return { ok: false, error: 'rate' };
  cache.put(ck, String(n + 1), 600);
  withLock(function () {
    var ss = ss_();
    ss.getSheetByName(SH.events).appendRow([new Date(), type, ch, lang, ver, vid, mod]);
    var tot = ss.getSheetByName(SH.totals), row = { visit: 2, share: 4, cite: 5 }[type];
    tot.getRange(row, 2).setValue(Number(tot.getRange(row, 2).getValue() || 0) + 1);
    if (type === 'visit' && vid) {
      var vs = ss.getSheetByName(SH.visitors);
      if (!vs.createTextFinder(vid).matchEntireCell(true).findNext()) { vs.appendRow([vid, new Date()]); tot.getRange(3, 2).setValue(Number(tot.getRange(3, 2).getValue() || 0) + 1); }
    }
  });
  cache.remove('stats');
  return { ok: true };
}
function stats() {
  var cache = CacheService.getScriptCache(), hit = cache.get('stats');
  if (hit) return JSON.parse(hit);
  var v = ss_().getSheetByName(SH.totals).getRange(2, 2, 5, 1).getValues();
  var res = { ok: true, visits: Number(v[0][0]) || 0, visitors: Number(v[1][0]) || 0, shares: Number(v[2][0]) || 0, cites: Number(v[3][0]) || 0, since: v[4][0] instanceof Date ? v[4][0].toISOString().slice(0, 10) : '' };
  cache.put('stats', JSON.stringify(res), 60);
  return res;
}
