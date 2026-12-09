// Tests for server/Kode.gs (central) and server/Konektor.gs (Collect data connector) with in-memory Apps Script stand-ins.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { loadScript, resp } = require('../dev/gas-mock');

const KODE = path.join(__dirname, '..', 'server', 'Kode.gs');
const KONEKTOR = path.join(__dirname, '..', 'server', 'Konektor.gs');

function world() {
  const env = {};
  const google = (url) => {
    if (/tokeninfo/.test(url)) return resp(/good/.test(url) ? 200 : 400, JSON.stringify({ aud: 'cid', email: 'Owner@Gmail.com', email_verified: 'true', sub: '42' }));
    if (/userinfo/.test(url)) return resp(200, JSON.stringify({ name: 'Pemilik', picture: 'https://x/p.png' }));
    if (/central/.test(url)) return null;
    throw new Error('unexpected ' + url);
  };
  env.central = loadScript(KODE, { urlFetch: google, replace: [["var CLIENT_ID = '';", "var CLIENT_ID = 'cid';"], ["var ADMIN_EMAILS = '';", "var ADMIN_EMAILS = 'owner@gmail.com';"]] });
  env.central.ctx.setup();
  env.konektor = loadScript(KONEKTOR, {
    replace: [["var CENTRAL_URL = '';", "var CENTRAL_URL = 'https://central/exec';"]],
    urlFetch: (url, o) => resp(200, JSON.stringify(env.central.post(JSON.parse(o.payload))))
  });
  env.konektor.ctx.siapkanKonektor();
  return env;
}
function codeFrom(mails) { return /(\d{6})/.exec(mails[mails.length - 1].subject)[1]; }

test('accounts: Google login, register with verification code, password login, modules', () => {
  const { central } = world();
  const g = central.post({ a: 'login', accessToken: 'good', app: 'stats' });
  assert.ok(g.ok && g.user.email === 'owner@gmail.com' && g.user.admin && g.user.plan === 'free');
  assert.deepStrictEqual(Object.keys(g.user.modules), ['collect', 'stats', 'q', 'meta']);
  assert.strictEqual(central.post({ a: 'register', email: 'eny@x.id', password: 'short' }).error, 'PASSWORD_WEAK');
  const r = central.post({ a: 'register', email: 'Eny@X.id', password: 'rahasia123', name: 'Eny' });
  assert.ok(r.ok && r.verify);
  assert.strictEqual(central.post({ a: 'registerVerify', email: 'eny@x.id', code: '000000' }).error, 'CODE_WRONG');
  const v = central.post({ a: 'registerVerify', email: 'eny@x.id', code: codeFrom(central.mails) });
  assert.ok(v.ok && v.session && v.user.name === 'Eny' && v.user.hasPassword);
  assert.strictEqual(central.post({ a: 'register', email: 'eny@x.id', password: 'rahasia123' }).error, 'EMAIL_EXISTS');
  assert.strictEqual(central.post({ a: 'passwordLogin', email: 'eny@x.id', password: 'salah12345' }).error, 'LOGIN_FAILED');
  const pl = central.post({ a: 'passwordLogin', email: 'eny@x.id', password: 'rahasia123' });
  assert.ok(pl.ok && pl.session);
  // password change revokes older sessions
  const sp = central.post({ a: 'setPassword', session: pl.session, old: 'rahasia123', password: 'barubaru99' });
  assert.ok(sp.ok && sp.session);
  assert.strictEqual(central.post({ a: 'me', session: pl.session }).error, 'SESSION_REVOKED');
  assert.ok(central.post({ a: 'me', session: sp.session }).ok);
  // forgot + reset
  assert.ok(central.post({ a: 'forgot', email: 'eny@x.id' }).ok);
  const rs = central.post({ a: 'reset', email: 'eny@x.id', code: codeFrom(central.mails), password: 'lagilagi77' });
  assert.ok(rs.ok && rs.session);
  assert.ok(central.post({ a: 'forgot', email: 'nobody@x.id' }).ok, 'same answer for unknown email');
});

test('payments: bundle product extends two modules; unknown product needs checking; duplicate ignored', () => {
  const { central } = world();
  const key = central.props.WEBHOOK_KEY;
  assert.strictEqual(central.post({ event: 'payment.received', data: {} }, { a: 'mayar', key: 'bad' }).error, 'KEY');
  const pay = (id, name, amount) => central.post({ event: 'payment.received', data: { id, customerEmail: 'Rita@Gmail.com', customerName: 'Rita', amount, productName: name } }, { a: 'mayar', key });
  assert.strictEqual(pay('T1', 'ARsitu Bundling Collect + Stats 3 bulan', 135000).status, 'diterapkan');
  assert.ok(pay('T1', 'ARsitu Bundling Collect + Stats 3 bulan', 135000).duplicate);
  assert.strictEqual(pay('T2', 'Produk lain', 12345).status, 'perlu dicek');
  const g = central.ctx.findUser('rita@gmail.com');
  const mods = central.ctx.modulesOf(g.v);
  assert.ok(mods.collect.active && mods.stats.active && !mods.q.active);
  const until = new Date(mods.stats.until), months = (until - Date.now()) / (30.4 * 864e5);
  assert.ok(months > 2.8 && months < 3.2);
  // all-in adds 1 month to each, stacking on the remaining time
  assert.strictEqual(pay('T3', 'ARsitu All-in 1 bulan', 70000).status, 'diterapkan');
  const m2 = central.ctx.modulesOf(central.ctx.findUser('rita@gmail.com').v);
  assert.ok(m2.q.active && new Date(m2.stats.until) > until);
  assert.ok(m2.meta.active, 'All-in includes ARsitu Meta');
  assert.ok(central.post({ a: 'plans' }).plans.length === 36);
  assert.strictEqual(central.post({ event: 'testing', data: {} }, { a: 'mayar', key }).test, true);
});

test('collect: projects, members, limits and the connector round trip', () => {
  const { central, konektor } = world();
  const owner = central.post({ a: 'login', accessToken: 'good' }).session;
  const reg = (email) => { central.post({ a: 'register', email, password: 'rahasia123' }); return central.post({ a: 'registerVerify', email, code: codeFrom(central.mails) }).session; };
  const enu = reg('enu@x.id'), viewer = reg('lihat@x.id'), stranger = reg('asing@x.id');
  const p = central.post({ a: 'projectCreate', session: owner, name: 'Survei Gizi Balita' });
  assert.ok(p.ok && p.project.role === 'owner');
  assert.strictEqual(central.post({ a: 'projectCreate', session: owner, name: 'Kedua' }).error, 'LIMIT_PROJECTS');
  const pid = p.project.id;
  assert.ok(central.post({ a: 'memberAdd', session: owner, id: pid, email: 'enu@x.id', role: 'enumerator' }).ok);
  assert.ok(central.post({ a: 'memberAdd', session: owner, id: pid, email: 'lihat@x.id', role: 'viewer' }).ok);
  assert.strictEqual(central.post({ a: 'memberAdd', session: enu, id: pid, email: 'z@x.id', role: 'viewer' }).error, 'FORBIDDEN');
  assert.strictEqual(central.post({ a: 'projects', session: enu }).projects[0].role, 'enumerator');
  assert.strictEqual(central.post({ a: 'members', session: owner, id: pid }).members.length, 3);
  // connect the connector
  assert.strictEqual(konektor.post({ a: 'bind', project: pid, session: enu }).error, 'FORBIDDEN');
  const b = konektor.post({ a: 'bind', project: pid, session: owner });
  assert.ok(b.ok, JSON.stringify(b));
  assert.ok(central.post({ a: 'projectUpdate', session: owner, id: pid, connector: 'https://script.google.com/macros/s/ABC/exec' }).ok);
  assert.strictEqual(central.post({ a: 'projectUpdate', session: owner, id: pid, connector: 'https://evil.example/exec' }).error, 'CONNECTOR_URL');
  // forms (free plan: 1 form)
  const form = { judul: 'Kuesioner Gizi', status: 'aktif', publik: true, pertanyaan: [
    { id: 'nama', tipe: 'teks', label: 'Nama' }, { id: 'bb', tipe: 'desimal', label: 'Berat' },
    { id: 'gejala', tipe: 'kotakcentang', label: 'Gejala', opsi: [{ v: '1', l: 'Demam' }, { v: '2', l: 'Batuk' }] },
    { id: 'skala', tipe: 'matriks', label: 'Skala', baris: [{ v: 'a', l: 'A' }, { v: 'b', l: 'B' }], opsi: [{ v: '1', l: '1' }, { v: '2', l: '2' }] },
    { id: 'foto', tipe: 'foto', label: 'Foto' }] };
  assert.strictEqual(konektor.post({ a: 'formSave', session: enu, project: pid, form }).error, 'FORBIDDEN');
  const fs1 = konektor.post({ a: 'formSave', session: owner, project: pid, form });
  assert.ok(fs1.ok && fs1.form.id, JSON.stringify(fs1));
  const fid = fs1.form.id;
  assert.strictEqual(konektor.post({ a: 'formSave', session: owner, project: pid, form: { judul: 'Kedua', pertanyaan: [] } }).error, 'LIMIT_FORMS');
  assert.strictEqual(konektor.post({ a: 'formSave', session: owner, project: pid, form: Object.assign({}, fs1.form, { judul: 'Kuesioner Gizi v2' }) }).form.versi, 2);
  // enumerator submits (idempotent), photo goes to Drive
  const item = { uuid: 'u1', formId: fid, data: { nama: 'Ani', bb: 12.5, gejala: ['1', '2'], skala: { a: '2', b: '1' }, foto: 'data:image/jpeg;base64,/9j/4AAQ' }, meta: { started: '2026-12-01T01:00:00Z' } };
  const s1 = konektor.post({ a: 'submit', session: enu, project: pid, items: [item] });
  assert.ok(s1.results[0].ok && !s1.results[0].duplicate, JSON.stringify(s1));
  assert.ok(konektor.post({ a: 'submit', session: enu, project: pid, items: [item] }).results[0].duplicate);
  assert.strictEqual(konektor.files.length, 1);
  // public submission: refused until the owner turns public filling on
  const pub = { uuid: 'u2', formId: fid, data: { nama: 'Budi' } };
  assert.strictEqual(konektor.post({ a: 'submit', project: pid, items: [pub] }).results[0].error, 'FORBIDDEN');
  central.post({ a: 'projectUpdate', session: owner, id: pid, publicFill: true });
  konektor.cache && Object.keys(konektor.cache).forEach((k) => delete konektor.cache[k]);
  assert.ok(konektor.post({ a: 'formGet', project: pid, id: fid }).ok);
  assert.ok(konektor.post({ a: 'submit', project: pid, items: [pub] }).results[0].ok);
  assert.strictEqual(central.post({ a: 'publicProject', id: pid }).connector, 'https://script.google.com/macros/s/ABC/exec');
  // reading data
  const all = konektor.post({ a: 'responses', session: viewer, project: pid, formId: fid });
  assert.strictEqual(all.rows.length, 2);
  const row = all.rows[0];
  assert.strictEqual(row.gejala, '1 2'); assert.strictEqual(row.skala__a, '2'); assert.ok(/drive.google.com/.test(row.foto)); assert.strictEqual(row._enumerator, 'enu@x.id');
  assert.strictEqual(konektor.post({ a: 'responses', session: enu, project: pid, formId: fid }).rows.length, 1, 'enumerator sees own only');
  assert.strictEqual(konektor.post({ a: 'responses', session: stranger, project: pid, formId: fid }).error, 'FORBIDDEN');
  assert.strictEqual(konektor.post({ a: 'responseDelete', session: viewer, project: pid, formId: fid, uuids: ['u2'] }).error, 'FORBIDDEN');
  assert.strictEqual(konektor.post({ a: 'responseDelete', session: owner, project: pid, formId: fid, uuids: ['u2'] }).deleted, 1);
  assert.ok(konektor.post({ a: 'responseUpdate', session: owner, project: pid, formId: fid, uuid: 'u1', values: { nama: 'Ani S.' } }).ok);
  assert.strictEqual(konektor.post({ a: 'responses', session: owner, project: pid, formId: fid }).rows[0].nama, 'Ani S.');
  assert.strictEqual(konektor.post({ a: 'summary', session: owner, project: pid }).forms[0].total, 1);
  // tasks: managers create; enumerators update their own status only
  const t = konektor.post({ a: 'taskSave', session: owner, project: pid, task: { title: 'Kunjungan rumah RW 03', pic: 'enu@x.id', target: 20 } });
  assert.ok(t.ok && t.task.status === 'todo');
  assert.strictEqual(konektor.post({ a: 'taskSave', session: enu, project: pid, task: { title: 'baru' } }).error, 'FORBIDDEN');
  const tu = konektor.post({ a: 'taskSave', session: enu, project: pid, task: { id: t.task.id, status: 'doing', done: 5 } });
  assert.ok(tu.ok, JSON.stringify(tu)); assert.ok(tu.ok && tu.task.status === 'doing' && tu.task.done === 5 && tu.task.title === 'Kunjungan rumah RW 03');
  assert.strictEqual(konektor.post({ a: 'tasks', session: viewer, project: pid }).tasks.length, 1);
  // removing a member takes access away (after the connector cache expires)
  assert.ok(central.post({ a: 'memberRemove', session: owner, id: pid, email: 'lihat@x.id' }).removed);
  Object.keys(konektor.cache).forEach((k) => delete konektor.cache[k]);
  assert.strictEqual(konektor.post({ a: 'responses', session: viewer, project: pid, formId: fid }).error, 'FORBIDDEN');
  // a connector bound to one project refuses another
  assert.strictEqual(konektor.post({ a: 'bind', project: 'pOTHER', session: owner }).error, 'ALREADY_BOUND');
});

test('meta: plans, All-in bought before Meta, separate project list, reviewer role and limits', () => {
  const { central } = world();
  const key = central.props.WEBHOOK_KEY;
  const plans = central.post({ a: 'plans' }).plans;
  assert.ok(plans.some(p => p.code === 'meta6' && p.modules.join() === 'meta'));
  assert.ok(plans.some(p => p.code === 'sm1' && p.modules.join() === 'stats,meta'));
  assert.deepStrictEqual(plans.find(p => p.code === 'all1').modules, ['collect', 'stats', 'q', 'meta']);
  // a user who holds Collect, Stats and Q (old All-in) gets Meta until the earliest of the three
  const C = central.ctx;
  C.beriAkses('lama@x.id', 'collect+stats', 2); C.beriAkses('lama@x.id', 'q', 1);
  let m = C.modulesOf(C.findUser('lama@x.id').v);
  assert.ok(m.meta.active && m.meta.until === m.q.until);
  C.beriAkses('dua@x.id', 'stats+q', 1);
  assert.ok(!C.modulesOf(C.findUser('dua@x.id').v).meta.active);
  // single Meta purchase
  const pay = central.post({ event: 'payment.received', data: { id: 'M1', customerEmail: 'reviewer@x.id', amount: 30000, productName: 'ARsitu Meta 1 bulan' } }, { a: 'mayar', key });
  assert.strictEqual(pay.status, 'diterapkan');
  m = C.modulesOf(C.findUser('reviewer@x.id').v);
  assert.ok(m.meta.active && !m.stats.active);
  // projects: Meta and Collect lists are separate; limits per module
  const owner = central.post({ a: 'login', accessToken: 'good' }).session;
  const cp = central.post({ a: 'projectCreate', session: owner, name: 'Survei' });
  const mp = central.post({ a: 'projectCreate', session: owner, name: 'Review hipertensi', app: 'meta' });
  assert.ok(cp.ok && mp.ok && mp.project.module === 'meta' && cp.project.module === 'collect' && /^m/.test(mp.project.id));
  assert.strictEqual(central.post({ a: 'projectCreate', session: owner, name: 'Review 2', app: 'meta' }).error, 'LIMIT_PROJECTS');
  const lm = central.post({ a: 'projects', session: owner, app: 'meta' });
  assert.deepStrictEqual(lm.projects.map(p => p.name), ['Review hipertensi']);
  assert.strictEqual(lm.limits.records, 300);
  assert.deepStrictEqual(central.post({ a: 'projects', session: owner }).projects.map(p => p.name), ['Survei']);
  assert.strictEqual(central.post({ a: 'memberAdd', session: owner, id: mp.project.id, email: 'a@x.id', role: 'enumerator' }).error, 'ROLE');
  assert.ok(central.post({ a: 'memberAdd', session: owner, id: mp.project.id, email: 'a@x.id', role: 'reviewer' }).ok);
  assert.ok(central.post({ a: 'memberAdd', session: owner, id: mp.project.id, email: 'b@x.id', role: 'reviewer' }).ok);
  assert.strictEqual(central.post({ a: 'memberAdd', session: owner, id: mp.project.id, email: 'c@x.id', role: 'reviewer' }).error, 'LIMIT_MEMBERS');
  assert.strictEqual(central.post({ a: 'memberAdd', session: owner, id: cp.project.id, email: 'a@x.id', role: 'reviewer' }).error, 'ROLE');
  const acc = central.post({ a: 'access', project: mp.project.id, session: owner });
  assert.ok(acc.ok && acc.module === 'meta' && acc.role === 'owner' && acc.limits.records === 300);
  assert.strictEqual(central.post({ a: 'publicProject', id: mp.project.id }).error, 'NOT_FOUND');
});

test('setup() upgrades an older server sheet: new user column, settings and Meta plans are added, data rows kept', () => {
  const { central } = world();
  const ss = central.ss, users = ss.getSheetByName('pengguna'), plans = ss.getSheetByName('paket'), set = ss.getSheetByName('pengaturan');
  // simulate a 1.0 sheet: no meta column header, no Meta plans or settings
  users._data[0].length = 16; plans._data.splice(1, plans._data.length, ...plans._data.slice(1).filter(r => !/meta/.test(r[3])));
  set._data.splice(1, set._data.length, ...set._data.slice(1).filter(r => !/meta/.test(r[0])));
  central.ctx.beriAkses('x@x.id', 'stats', 1);
  central.ctx.setup();
  assert.strictEqual(users._data[0][16], 'meta_sampai');
  assert.ok(plans._data.some(r => r[0] === 'meta1') && plans._data.filter(r => r[0] === 'stats1').length === 1);
  assert.ok(set._data.some(r => r[0] === 'free_meta_records'));
  assert.ok(central.ctx.modulesOf(central.ctx.findUser('x@x.id').v).stats.active);
});

test('Ajak Teman: code, sign-up through a link, time bonus, money bonus, withdrawal and admin processing', () => {
  const { central } = world();
  const key = central.props.WEBHOOK_KEY;
  const admin = central.post({ a: 'login', accessToken: 'good' });            // owner@gmail.com is the admin
  const regUser = (email, ref) => {
    central.post({ a: 'register', email, password: 'rahasia123', name: email.split('@')[0], ref });
    return central.post({ a: 'registerVerify', email, code: codeFrom(central.mails), ref });
  };
  const ani = regUser('ani@x.id');
  const info0 = central.post({ a: 'referral', session: ani.session });
  assert.ok(info0.ok && /^[A-Z2-9]{7}$/.test(info0.code) && info0.choice === 'masa' && info0.balance === 0 && info0.rules.percent === 5 && info0.rules.minWithdraw === 100000);
  assert.strictEqual(central.post({ a: 'referral', session: ani.session }).code, info0.code, 'code is stable');
  // friend signs up with the code (lower case also works); a self-referral and a code given at a later sign-in are ignored
  const budi = regUser('budi@x.id', info0.code.toLowerCase());
  assert.ok(budi.ok);
  regUser('ani2@x.id', 'ZZZZZZZ');
  assert.strictEqual(central.post({ a: 'referral', session: ani.session }).friends, 1);
  const later = central.post({ a: 'passwordLogin', email: 'ani2@x.id', password: 'rahasia123', ref: info0.code });
  assert.ok(later.ok);
  assert.strictEqual(central.post({ a: 'referral', session: ani.session }).friends, 1, 'existing accounts are not re-linked');
  // time bonus (default): 6-month plan bought by the friend gives 18 days on the same module
  const pay = (id, email, name, amount) => central.post({ event: 'payment.received', data: { id, customerEmail: email, amount, productName: name } }, { a: 'mayar', key });
  assert.strictEqual(pay('T1', 'budi@x.id', 'ARsitu Stats 6 bulan', 149000).status, 'diterapkan');
  let me = central.post({ a: 'me', session: ani.session }).user;
  const days = (new Date(me.modules.stats.until) - Date.now()) / 864e5;
  assert.ok(days > 17.9 && days < 18.1, 'stats extended by 18 days: ' + days);
  assert.ok(!me.modules.collect.active);
  let info = central.post({ a: 'referral', session: ani.session });
  assert.strictEqual(info.days, 18); assert.strictEqual(info.items[0].kind, 'masa'); assert.strictEqual(info.items[0].friend, 'b***i@x.id');
  // switch to money: 5% of each later transaction
  assert.strictEqual(central.post({ a: 'referralChoice', session: ani.session, choice: 'uang' }).choice, 'uang');
  pay('T2', 'budi@x.id', 'ARsitu All-in 12 bulan', 579000);       // 28950
  pay('T2', 'budi@x.id', 'ARsitu All-in 12 bulan', 579000);       // duplicate webhook: no double credit
  info = central.post({ a: 'referral', session: ani.session });
  assert.strictEqual(info.balance, 28950); assert.strictEqual(info.transactions, 2);
  // below the minimum
  const dest = { method: 'bank', provider: 'BCA', number: '1234567890', holder: 'Ani' };
  assert.strictEqual(central.post(Object.assign({ a: 'withdrawRequest', session: ani.session }, dest)).error, 'WITHDRAW_MIN');
  assert.strictEqual(central.post({ a: 'withdrawRequest', session: ani.session, method: 'bank', provider: '', number: '1', holder: '' }).error, 'WITHDRAW_DATA');
  for (let i = 3; i <= 6; i++) pay('T' + i, 'budi@x.id', 'ARsitu All-in 12 bulan', 579000);
  info = central.post({ a: 'referral', session: ani.session });
  assert.strictEqual(info.balance, 28950 * 5);
  assert.strictEqual(central.post(Object.assign({ a: 'withdrawRequest', session: ani.session, amount: 999999 }, dest)).error, 'WITHDRAW_BALANCE');
  const w = central.post(Object.assign({ a: 'withdrawRequest', session: ani.session }, dest));
  assert.ok(w.ok && w.amount === 144750 && /^WD/.test(w.id));
  assert.ok(central.mails.some((m) => m.to === 'owner@gmail.com' && /Penarikan/.test(m.subject)), 'admin is emailed');
  assert.strictEqual(central.post(Object.assign({ a: 'withdrawRequest', session: ani.session }, dest)).error, 'WITHDRAW_PENDING');
  info = central.post({ a: 'referral', session: ani.session });
  assert.strictEqual(info.balance, 0); assert.ok(info.pending); assert.strictEqual(info.withdrawals[0].number, '1234567890');
  // admin page
  assert.strictEqual(central.post({ a: 'adminReferral', session: ani.session }).error, 'FORBIDDEN');
  const ar = central.post({ a: 'adminReferral', session: admin.session });
  assert.ok(ar.ok && ar.totals.pendingCount === 1 && ar.totals.money === 144750 && ar.totals.days === 18 && ar.totals.friends === 1);
  assert.strictEqual(ar.referrers[0].email, 'ani@x.id'); assert.strictEqual(ar.withdrawals[0].status, 'menunggu'); assert.strictEqual(ar.withdrawals[0].email, 'ani@x.id');
  // rejection needs a note and gives the balance back; a new request then succeeds and is marked transferred
  assert.strictEqual(central.post({ a: 'adminWithdrawal', session: admin.session, id: w.id, status: 'ditolak' }).error, 'NOTE_REQUIRED');
  assert.ok(central.post({ a: 'adminWithdrawal', session: admin.session, id: w.id, status: 'ditolak', note: 'Nama rekening tidak sesuai' }).ok);
  assert.strictEqual(central.post({ a: 'referral', session: ani.session }).balance, 144750);
  const w2 = central.post(Object.assign({ a: 'withdrawRequest', session: ani.session, amount: 100000 }, dest, { method: 'ewallet', provider: 'DANA', number: '0812-3456-789' }));
  assert.ok(w2.ok && w2.amount === 100000);
  assert.ok(central.post({ a: 'adminWithdrawal', session: admin.session, id: w2.id, status: 'ditransfer', note: 'ref 889' }).ok);
  assert.strictEqual(central.post({ a: 'adminWithdrawal', session: admin.session, id: w2.id, status: 'ditolak', note: 'x' }).error, 'WITHDRAW_DONE');
  assert.ok(central.mails.some((m) => m.to === 'ani@x.id' && /sudah ditransfer/.test(m.subject)));
  info = central.post({ a: 'referral', session: ani.session });
  assert.strictEqual(info.balance, 44750); assert.strictEqual(info.withdrawals[0].status, 'ditransfer'); assert.strictEqual(info.withdrawals[0].number, '08123456789');
  // the friend's own account shows no referral earnings; transactions after 12 months earn nothing
  const users = central.ss.getSheetByName('pengguna');
  const rows = users.getRange(1, 1, users.getLastRow(), 25).getValues(), hi = rows[0].indexOf('diajak_tgl'), bi = rows.findIndex((r) => r[0] === 'budi@x.id');
  users.getRange(bi + 1, hi + 1).setValue(new Date(Date.now() - 400 * 864e5));
  pay('T9', 'budi@x.id', 'ARsitu All-in 12 bulan', 579000);
  assert.strictEqual(central.post({ a: 'referral', session: ani.session }).transactions, 6);
});

test('Ajak Teman: the setting ref_aktif=tidak turns it off; setup() adds the new sheets and columns', () => {
  const { central } = world();
  const ss = central.ss;
  assert.ok(ss.getSheetByName('referal') && ss.getSheetByName('penarikan'));
  const head = ss.getSheetByName('pengguna').getRange(1, 1, 1, 21).getValues()[0];
  assert.deepStrictEqual(head.slice(17), ['kode_referal', 'diajak_oleh', 'diajak_tgl', 'hadiah_referal']);
  const st = ss.getSheetByName('pengaturan'), vals = st.getRange(1, 1, st.getLastRow(), 2).getValues();
  const i = vals.findIndex((r) => r[0] === 'ref_aktif'); assert.ok(i > 0);
  st.getRange(i + 1, 2).setValue('tidak'); delete central.cache.set_ref_aktif;
  const a = central.post({ a: 'login', accessToken: 'good' });
  const code = central.post({ a: 'referral', session: a.session }).code;
  central.post({ a: 'register', email: 'c@x.id', password: 'rahasia123', ref: code });
  central.post({ a: 'registerVerify', email: 'c@x.id', code: codeFrom(central.mails), ref: code });
  assert.strictEqual(central.post({ a: 'referral', session: a.session }).friends, 0);
  assert.strictEqual(central.post({ a: 'referral', session: a.session }).rules.active, false);
});

test('Langganan Institusi: purchase, seats by e-mail, redeem code, domain, renew, add seats, managers, admin', () => {
  const { central } = world();
  const key = central.props.WEBHOOK_KEY;
  const admin = central.post({ a: 'login', accessToken: 'good' });   // owner@gmail.com is the admin
  const reg = (email) => { central.post({ a: 'register', email, password: 'rahasia123', name: email.split('@')[0] }); return central.post({ a: 'registerVerify', email, code: codeFrom(central.mails) }); };
  const pay = (id, email, name, amount) => central.post({ event: 'payment.received', data: { id, customerEmail: email, customerName: 'Fakultas Kedokteran', amount, productName: name } }, { a: 'mayar', key });
  const pl = central.post({ a: 'plans' });
  assert.strictEqual(pl.orgPlans.length, 8);
  assert.ok(pl.plans.every((p) => !p.seats), 'institution plans are kept out of the personal list');
  const t10 = pl.orgPlans.find((p) => p.code === 'lbg10-12');
  assert.strictEqual(t10.seats, 10); assert.strictEqual(t10.price, 4632000); assert.strictEqual(t10.was, 5790000);
  // staff of the faculty buys 10 seats for 12 months (no intent: a new institution)
  const tu = reg('tu@fk.unud.ac.id');
  assert.strictEqual(pay('O1', 'tu@fk.unud.ac.id', 'ARsitu Lembaga 10 akun 12 bulan', 4632000).status, 'diterapkan');
  let mine = central.post({ a: 'orgMine', session: tu.session });
  assert.strictEqual(mine.manages.length, 1);
  const org = mine.manages[0].id;
  assert.strictEqual(mine.manages[0].seats, 10); assert.strictEqual(mine.manages[0].used, 0);
  assert.strictEqual(central.post({ a: 'me', session: tu.session }).user.modules.stats.active, false, 'the buyer has no seat until added');
  // add members by e-mail (one invalid, one duplicate); they get All-in and an e-mail
  const r = central.post({ a: 'orgMembersAdd', session: tu.session, org, emails: 'a@x.id, b@x.id\nB@x.id; bukan-email tu@fk.unud.ac.id' });
  assert.deepStrictEqual(r.added, ['a@x.id', 'b@x.id', 'tu@fk.unud.ac.id']); assert.deepStrictEqual(r.invalid, ['bukan-email']);
  assert.ok(central.mails.some((m) => m.to === 'a@x.id' && /Fakultas Kedokteran/.test(m.subject)));
  const a = reg('a@x.id');
  let me = central.post({ a: 'me', session: a.session }).user;
  assert.ok(me.modules.meta.active && me.modules.collect.active && me.modules.stats.org === 'Fakultas Kedokteran');
  // personal subscription longer than the institution: the later date wins and nothing personal is lost
  central.ctx.beriAkses('a@x.id', 'q', 24);
  me = central.post({ a: 'me', session: a.session }).user;
  assert.ok(!me.modules.q.org && new Date(me.modules.q.until) - Date.now() > 600 * 864e5);
  // redeem code
  const g = central.post({ a: 'orgGet', session: tu.session, org });
  assert.ok(/^LBG-[A-Z2-9]{6}$/.test(g.code) && g.codeOn && g.members.length === 3 && g.packs.length === 1 && /^ARS\/\d{4}\/\d{2}\/0001$/.test(g.packs[0].receipt));
  assert.strictEqual(g.members.find((m) => m.email === 'a@x.id').registered, true);
  const c = reg('c@gmail.com');
  assert.strictEqual(central.post({ a: 'orgRedeem', session: c.session, code: 'LBG-XXXXXX' }).error, 'CODE_INVALID');
  const rd = central.post({ a: 'orgRedeem', session: c.session, code: g.code.toLowerCase() });
  assert.ok(rd.ok && rd.org === 'Fakultas Kedokteran' && rd.user.modules.stats.active);
  // domain: public domains and domains the managers do not own are refused
  assert.strictEqual(central.post({ a: 'orgDomains', session: tu.session, org, domains: 'gmail.com' }).error, 'DOMAIN_PUBLIC');
  assert.strictEqual(central.post({ a: 'orgDomains', session: tu.session, org, domains: 'ui.ac.id' }).error, 'DOMAIN_NOT_YOURS');
  assert.ok(central.post({ a: 'orgDomains', session: tu.session, org, domains: 'unud.ac.id' }).ok);
  const dsn = reg('dosen@unud.ac.id');     // sign-in joins automatically
  assert.ok(central.post({ a: 'me', session: dsn.session }).user.modules.meta.active);
  assert.strictEqual(central.post({ a: 'orgGet', session: tu.session, org }).members.find((m) => m.email === 'dosen@unud.ac.id').how, 'domain');
  // fill up to 10, then the list is full
  central.post({ a: 'orgMembersAdd', session: tu.session, org, emails: ['e1@x.id', 'e2@x.id', 'e3@x.id', 'e4@x.id', 'e5@x.id'], notify: false });
  const full = central.post({ a: 'orgMembersAdd', session: tu.session, org, emails: ['e6@x.id'] });
  assert.deepStrictEqual(full.full, ['e6@x.id']);
  const z = reg('z@x.id');
  assert.strictEqual(central.post({ a: 'orgRedeem', session: z.session, code: g.code }).error, 'ORG_FULL');
  // add seats from the dashboard (intent): +30 seats now, for 6 months
  const it = central.post({ a: 'orgIntent', session: tu.session, kind: 'add', org, plan: 'lbg30-6' });
  assert.ok(it.ok);
  pay('O2', 'tu@fk.unud.ac.id', 'ARsitu Lembaga 30 akun 6 bulan', 7329000);
  mine = central.post({ a: 'orgMine', session: tu.session });
  assert.strictEqual(mine.manages.length, 1); assert.strictEqual(mine.manages[0].seats, 40);
  assert.ok(central.post({ a: 'orgRedeem', session: z.session, code: g.code }).ok);
  // remove a member: access ends; leaving works too
  assert.ok(central.post({ a: 'orgMemberRemove', session: tu.session, org, email: 'c@gmail.com' }).ok);
  assert.strictEqual(central.post({ a: 'me', session: c.session }).user.modules.stats.active, false);
  assert.ok(central.post({ a: 'orgLeave', session: z.session, org }).ok);
  assert.strictEqual(central.post({ a: 'me', session: z.session }).user.modules.stats.active, false);
  // renewal without intent: starts at the end of the current term
  const endBefore = new Date(central.post({ a: 'orgMine', session: tu.session }).manages[0].until);
  pay('O3', 'tu@fk.unud.ac.id', 'ARsitu Lembaga 10 akun 12 bulan', 4632000);
  const endAfter = new Date(central.post({ a: 'orgMine', session: tu.session }).manages[0].until);
  assert.ok(endAfter - endBefore > 360 * 864e5);
  // managers: a second manager can manage; the owner cannot be removed; others are forbidden
  const st = reg('staf@fk.unud.ac.id');
  assert.strictEqual(central.post({ a: 'orgGet', session: st.session, org }).error, 'FORBIDDEN');
  assert.ok(central.post({ a: 'orgManagers', session: tu.session, org, email: 'staf@fk.unud.ac.id' }).ok);
  assert.ok(central.post({ a: 'orgGet', session: st.session, org }).ok);
  assert.strictEqual(central.post({ a: 'orgManagers', session: st.session, org, op: 'remove', email: 'tu@fk.unud.ac.id' }).error, 'OWNER');
  assert.ok(central.post({ a: 'orgUpdate', session: st.session, org, name: 'FK Universitas Udayana', npwp: '01.234.567.8-901.000', address: 'Denpasar' }).ok);
  assert.strictEqual(central.post({ a: 'orgMine', session: a.session }).memberOf[0].name, 'FK Universitas Udayana');
  // institution purchases do not earn Ajak Teman rewards
  const payRows = central.ss.getSheetByName('pembayaran').getRange(2, 1, 3, 14).getValues();
  assert.ok(payRows.every((x) => /lembaga/.test(x[13]) && !/referal/.test(x[13])));
  // quote request and admin
  assert.ok(central.post({ a: 'orgQuote', session: st.session, org: 'Universitas Udayana', seats: 400, months: 12, phone: '0812', message: 'Untuk seluruh fakultas' }).ok);
  assert.strictEqual(central.post({ a: 'adminOrgs', session: st.session }).error, 'FORBIDDEN');
  const ao = central.post({ a: 'adminOrgs', session: admin.session });
  assert.strictEqual(ao.orgs.length, 1); assert.strictEqual(ao.quotes[0].seats, 400);
  const made = central.post({ a: 'adminOrgSave', session: admin.session, name: 'Universitas Udayana', owner: 'rektorat@unud.ac.id', seats: 400, months: 12, amount: 90000000 });
  assert.ok(made.ok && made.receipt);
  assert.ok(central.post({ a: 'adminQuote', session: admin.session, row: ao.quotes[0].row, status: 'selesai', note: made.id }).ok);
  assert.ok(central.post({ a: 'adminOrgSave', session: admin.session, id: org, status: 'nonaktif' }).ok);
  assert.strictEqual(central.post({ a: 'me', session: a.session }).user.modules.stats.active, false, 'a deactivated institution gives no access');
});
