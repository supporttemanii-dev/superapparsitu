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
  assert.deepStrictEqual(Object.keys(g.user.modules), ['collect', 'stats', 'q']);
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
  assert.ok(central.post({ a: 'plans' }).plans.length === 28);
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
