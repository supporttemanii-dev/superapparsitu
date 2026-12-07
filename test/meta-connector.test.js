// Tests for server/KonektorMeta.gs (ARsitu Meta data connector) with the central server, both in memory.
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { loadScript, resp } = require('../dev/gas-mock');

const KODE = path.join(__dirname, '..', 'server', 'Kode.gs');
const META = path.join(__dirname, '..', 'server', 'KonektorMeta.gs');

function world() {
  const env = {};
  const google = (url) => {
    if (/tokeninfo/.test(url)) return resp(200, JSON.stringify({ aud: 'cid', email: 'lead@x.id', email_verified: 'true', sub: '1' }));
    if (/userinfo/.test(url)) return resp(200, JSON.stringify({ name: 'Lead' }));
    throw new Error('unexpected ' + url);
  };
  env.central = loadScript(KODE, { urlFetch: google, replace: [["var CLIENT_ID = '';", "var CLIENT_ID = 'cid';"]] });
  env.central.ctx.setup();
  env.meta = loadScript(META, {
    name: 'meta',
    replace: [["var CENTRAL_URL = '';", "var CENTRAL_URL = 'https://central/exec';"]],
    urlFetch: (url, o) => resp(200, JSON.stringify(env.central.post(JSON.parse(o.payload))))
  });
  const c = env.central;
  const reg = (email) => { c.post({ a: 'register', email, password: 'rahasia123' }); return c.post({ a: 'registerVerify', email, code: /(\d{6})/.exec(c.mails[c.mails.length - 1].subject)[1] }).session; };
  env.owner = c.post({ a: 'login', accessToken: 'good' }).session;
  env.r1 = reg('r1@x.id'); env.r2 = reg('r2@x.id'); env.view = reg('lihat@x.id'); env.out = reg('luar@x.id');
  c.ctx.beriAkses('lead@x.id', 'meta', 1);
  const p = c.post({ a: 'projectCreate', session: env.owner, name: 'Review', app: 'meta' });
  env.pid = p.project.id;
  for (const [e, role] of [['r1@x.id', 'reviewer'], ['r2@x.id', 'reviewer'], ['lihat@x.id', 'viewer']]) assert.ok(c.post({ a: 'memberAdd', session: env.owner, id: env.pid, email: e, role }).ok);
  env.call = (session, a, body) => env.meta.post(Object.assign({ a, project: env.pid, session }, body || {}));
  return env;
}

test('meta connector: bind, settings, import, blind two-reviewer screening, conflicts, full text, extraction', () => {
  const w = world(), { call } = w;
  assert.strictEqual(w.meta.post({ a: 'ping' }).app, 'arsitu-meta-connector');
  assert.strictEqual(call(w.r1, 'bind').error, 'FORBIDDEN');
  const b = call(w.owner, 'bind');
  assert.ok(b.ok && b.sheetUrl, JSON.stringify(b));
  assert.strictEqual(call(w.out, 'state').error, 'FORBIDDEN');
  // settings (lead only), long values are split over several cells
  const crit = { title: 'Latihan dan tekanan darah', include: 'RCT pada dewasa', exclude: 'x'.repeat(100000) };
  assert.strictEqual(call(w.r1, 'settingsSave', { key: 'protocol', value: crit }).error, 'FORBIDDEN');
  assert.ok(call(w.owner, 'settingsSave', { key: 'protocol', value: crit }).ok);
  assert.ok(call(w.owner, 'settingsSave', { key: 'screening', value: { reviewersTA: 2, reviewersFT: 2, reasons: ['Desain salah', 'Populasi salah'] } }).ok);
  const st = call(w.r1, 'state');
  assert.strictEqual(st.settings.protocol.exclude.length, 100000);
  assert.strictEqual(st.role, 'reviewer');
  // import in two chunks of one batch; formula-like text stays text
  const recs = Array.from({ length: 6 }, (_, i) => ({ judul: (i === 0 ? '=SUM(A1)' : 'Studi ' + i), abstrak: 'Abstrak ' + i, tahun: String(2010 + i), doi: '10.1/' + i }));
  const i1 = call(w.owner, 'import', { source: 'PubMed', file: 'pubmed.nbib', query: 'exercise AND hypertension', records: recs.slice(0, 4) });
  assert.ok(i1.ok && i1.added === 4);
  const i2 = call(w.owner, 'import', { importId: i1.importId, records: recs.slice(4) });
  assert.ok(i2.ok && i2.importId === i1.importId);
  assert.strictEqual(call(w.r1, 'import', { records: recs }).error, 'FORBIDDEN');
  let refs = call(w.r1, 'refs').refs;
  assert.strictEqual(refs.length, 6);
  assert.strictEqual(refs[0].judul, '=SUM(A1)');
  assert.strictEqual(call(w.owner, 'state').imports[0].count, 6);
  const [a, bb, cc, dd, ee, ff] = refs.map(r => r.id);
  // duplicates
  assert.ok(call(w.owner, 'duplicates', { pairs: [{ id: ff, of: ee }] }).changed === 1);
  assert.strictEqual(call(w.owner, 'state').imports[0].duplicates, 1);
  // title/abstract: both include (maybe counts as include) -> full text; both exclude -> excluded; disagreement -> conflict
  call(w.r1, 'vote', { id: a, stage: 'ta', decision: 'include' });
  let v = call(w.r2, 'vote', { id: a, stage: 'ta', decision: 'maybe' });
  assert.ok(v.decided && v.ref.tahap === 'ft');
  call(w.r1, 'vote', { id: bb, stage: 'ta', decision: 'exclude' });
  v = call(w.r2, 'vote', { id: bb, stage: 'ta', decision: 'exclude' });
  assert.strictEqual(v.ref.tahap, 'excluded_ta');
  v = call(w.r1, 'vote', { id: cc, stage: 'ta', decision: 'include' });
  assert.ok(!v.decided && v.ref.votes.ta.n === 1 && v.ref.votes.ta.mine.decision === 'include');
  assert.strictEqual(v.ref.votes.ta.all, undefined, 'reviewers do not see other votes');
  v = call(w.r2, 'vote', { id: cc, stage: 'ta', decision: 'exclude' });
  assert.ok(!v.decided && v.ref.votes.ta.conflict);
  // the reviewer cannot see the other vote; the lead sees both and resolves
  const leadView = call(w.owner, 'refs').refs.find(r => r.id === cc);
  assert.strictEqual(leadView.votes.ta.all.length, 2);
  assert.strictEqual(call(w.r1, 'resolve', { id: cc, stage: 'ta', decision: 'include' }).error, 'FORBIDDEN');
  assert.strictEqual(call(w.owner, 'resolve', { id: cc, stage: 'ta', decision: 'include' }).ref.tahap, 'ft');
  assert.strictEqual(call(w.r1, 'vote', { id: cc, stage: 'ta', decision: 'exclude' }).error, 'STAGE_CLOSED');
  // full text: exclusion needs a reason; different reasons are a conflict
  assert.strictEqual(call(w.r1, 'vote', { id: a, stage: 'ft', decision: 'exclude' }).error, 'REASON_REQUIRED');
  call(w.r1, 'vote', { id: a, stage: 'ft', decision: 'include' });
  assert.strictEqual(call(w.r2, 'vote', { id: a, stage: 'ft', decision: 'include' }).ref.tahap, 'included');
  call(w.r1, 'vote', { id: cc, stage: 'ft', decision: 'exclude', reason: 'Desain salah' });
  v = call(w.r2, 'vote', { id: cc, stage: 'ft', decision: 'exclude', reason: 'Populasi salah' });
  assert.ok(v.ref.votes.ft.conflict);
  v = call(w.owner, 'resolve', { id: cc, stage: 'ft', decision: 'exclude', reason: 'Desain salah' });
  assert.ok(v.ref.tahap === 'excluded_ft' && v.ref.alasan === 'Desain salah');
  // incremental sync returns only changed rows
  const t0 = call(w.r1, 'refs').serverTime;
  const t1 = new Date(new Date(t0).getTime() + 5);
  while (Date.now() < t1.getTime()) { /* wait a few ms so the next change is strictly later */ }
  call(w.r1, 'vote', { id: dd, stage: 'ta', decision: 'include' });
  assert.deepStrictEqual(call(w.r1, 'refs', { since: t0 }).refs.map(r => r.id), [dd]);
  // move back, viewer is read-only
  assert.strictEqual(call(w.view, 'vote', { id: dd, stage: 'ta', decision: 'include' }).error, 'FORBIDDEN');
  assert.ok(call(w.view, 'refs').refs.find(r => r.id === cc).votes.ft.all.length === 2);
  assert.strictEqual(call(w.owner, 'move', { ids: [cc], to: 'ft' }).moved, 1);
  assert.strictEqual(call(w.owner, 'refs').refs.find(r => r.id === cc).tahap, 'ft');
  // full text file round trip
  const pdf = Buffer.from('%PDF-1.4 test').toString('base64');
  assert.ok(call(w.r1, 'fileUpload', { id: a, name: 'smith2015.pdf', data: pdf }).ok);
  const fg = call(w.view, 'fileGet', { id: a });
  assert.ok(fg.ok && Buffer.from(fg.data, 'base64').toString() === '%PDF-1.4 test' && fg.name === 'smith2015.pdf');
  // extraction: reviewers see own + consensus; lead sees all; consensus is lead-only
  assert.ok(call(w.r1, 'extractSave', { id: a, data: { n: 40 }, status: 'done' }).ok);
  assert.ok(call(w.r2, 'extractSave', { id: a, data: { n: 42 }, status: 'done' }).ok);
  assert.strictEqual(call(w.r1, 'extractSave', { id: a, data: { n: 40 }, consensus: true }).error, 'FORBIDDEN');
  assert.ok(call(w.owner, 'extractSave', { id: a, data: { n: 40 }, consensus: true, status: 'done' }).ok);
  assert.deepStrictEqual(call(w.r1, 'extractions').items.map(x => x.who).sort(), ['_konsensus', 'r1@x.id']);
  assert.strictEqual(call(w.owner, 'extractions').items.length, 3);
  // risk of bias per tool
  assert.ok(call(w.r2, 'robSave', { id: a, tool: 'rob2', data: { d1: 'low' } }).ok);
  assert.ok(call(w.r2, 'robSave', { id: a, tool: 'rob2', data: { d1: 'high' } }).ok);
  const rb = call(w.owner, 'robs').items;
  assert.ok(rb.length === 1 && rb[0].data.d1 === 'high' && rb[0].tool === 'rob2');
  assert.ok(call(w.owner, 'log').items.length > 5);
  // delete an import batch removes its references and votes
  assert.strictEqual(call(w.owner, 'importDelete', { id: i1.importId }).removed, 6);
  assert.strictEqual(call(w.owner, 'refs').refs.length, 0);
});

test('meta connector: record limit of the free plan, single-reviewer screening, local mode', () => {
  const w = world(), { call } = w;
  call(w.owner, 'bind');
  w.central.ctx.setup();
  // a free owner (no Meta plan): 300 references
  const free = w.central.ctx.findUser('lead@x.id');
  w.central.ss.getSheetByName('pengguna').getRange(free.row, 17).setValue('');
  w.meta.cache && Object.keys(w.meta.cache).forEach(k => delete w.meta.cache[k]);
  const many = Array.from({ length: 301 }, (_, i) => ({ judul: 'S' + i }));
  assert.strictEqual(call(w.owner, 'import', { records: many.slice(0, 301) }).error, 'LIMIT_RECORDS');
  assert.ok(call(w.owner, 'import', { records: many.slice(0, 300) }).ok);
  call(w.owner, 'settingsSave', { key: 'screening', value: { reviewersTA: 1, reviewersFT: 1 } });
  const id = call(w.owner, 'refs').refs[0].id;
  assert.strictEqual(call(w.r1, 'vote', { id, stage: 'ta', decision: 'include' }).ref.tahap, 'ft');
  // local mode: no central server, the browser user is the owner
  const local = loadScript(META, { name: 'local', replace: [['var LOCAL_MODE = false;', 'var LOCAL_MODE = true;']], urlFetch: () => { throw new Error('no network'); } });
  assert.ok(local.post({ a: 'bind' }).ok);
  assert.ok(local.post({ a: 'import', records: [{ judul: 'A' }] }).ok);
  const r = local.post({ a: 'refs' }).refs[0];
  assert.strictEqual(local.post({ a: 'state' }).role, 'owner');
  assert.strictEqual(local.post({ a: 'vote', id: r.id, stage: 'ta', decision: 'exclude' }).ref.votes.ta.n, 1);
});
