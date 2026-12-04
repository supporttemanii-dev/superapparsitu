// ARsitu Collect: automatic Data Connector installer against a fake Google Drive + Apps Script API.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');

function setup(opts) {
  opts = opts || {};
  const calls = [];
  const ok = (j) => ({ ok: true, status: 200, json: async () => j, text: async () => JSON.stringify(j) });
  const fake = async (url, o) => {
    o = o || {}; const body = o.body ? JSON.parse(o.body) : null;
    calls.push({ url, method: o.method || 'GET', body });
    if (/\/server\/Konektor\.gs$/.test(url)) return { ok: true, text: async () => fs.readFileSync(path.join(ROOT, 'server', 'Konektor.gs'), 'utf8') };
    if (/\/server\/appsscript\.json$/.test(url)) return { ok: true, text: async () => fs.readFileSync(path.join(ROOT, 'server', 'appsscript.json'), 'utf8') };
    if (/drive\/v3\/files\?q=/.test(url)) return ok({ files: opts.rootExists ? [{ id: 'ROOT1', name: 'ARsitu Collect' }] : [] });
    if (/drive\/v3\/files/.test(url)) return ok({ id: body.mimeType.indexOf('folder') > 0 ? 'FOLD_' + body.name : 'SHEET1', webViewLink: 'https://docs.google.com/spreadsheets/d/SHEET1/edit' });
    if (/script\.googleapis\.com\/v1\/projects$/.test(url)) {
      if (opts.apiOff) return { ok: false, status: 403, json: async () => ({ error: { message: 'User has not enabled the Apps Script API. Enable it by visiting https://script.google.com/home/usersettings' } }) };
      return ok({ scriptId: 'SCRIPT1' });
    }
    if (/\/content$/.test(url)) return ok({});
    if (/\/versions$/.test(url)) return ok({ versionNumber: 3 });
    if (/\/deployments$/.test(url) && o.method === 'POST') return ok({ deploymentId: 'DEP1', entryPoints: [{ entryPointType: 'WEB_APP', webApp: { url: 'https://script.google.com/macros/s/DEP1/exec' } }] });
    if (/\/deployments$/.test(url)) return ok({ deployments: [{ deploymentId: 'HEAD', entryPoints: [] }, { deploymentId: 'DEP1', entryPoints: [{ entryPointType: 'WEB_APP', webApp: { url: 'https://script.google.com/macros/s/DEP1/exec' } }] }] });
    if (/\/deployments\/DEP1$/.test(url)) return ok({});
    if (/macros\/s\/DEP1\/exec/.test(url)) return ok({ ok: true, app: 'arsitu-connector' });
    throw new Error('unexpected ' + url);
  };
  const ctx = { console, fetch: fake, setTimeout, localStorage: { setItem() {}, getItem() { return null; } },
    ARSITU: { base: 'https://arsitu.test/', config: { serverUrl: 'https://script.google.com/macros/s/CENTRAL/exec' }, googleTokenFor: async () => ({ token: 'tok', email: 'owner@gmail.com' }) },
    L: (a) => a, Lib: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'collect', 'js', 'installer.js'), 'utf8').replace('const Installer =', 'var Installer = this.Installer ='), ctx);
  return { I: ctx.Installer, calls };
}

test('install creates folder, spreadsheet, bound script with the server URL, version and web-app deployment', async () => {
  const { I, calls } = setup();
  const steps = [];
  const r = await I.install({ id: 'p1', name: 'Survei Gizi' }, { onStep: (i) => steps.push(i) });
  assert.strictEqual(r.url, 'https://script.google.com/macros/s/DEP1/exec');
  assert.strictEqual(r.scriptId, 'SCRIPT1');
  assert.deepStrictEqual(steps, [1, 2, 3, 4]);
  const create = calls.find(c => /v1\/projects$/.test(c.url));
  assert.strictEqual(create.body.parentId, 'SHEET1', 'script is bound to the new spreadsheet');
  const content = calls.find(c => /\/content$/.test(c.url)).body.files;
  assert.ok(content.find(f => f.name === 'Konektor').source.includes("var CENTRAL_URL = 'https://script.google.com/macros/s/CENTRAL/exec';"));
  assert.ok(JSON.parse(content.find(f => f.name === 'appsscript').source).webapp.access === 'ANYONE_ANONYMOUS');
  const folders = calls.filter(c => c.body && /folder/.test(c.body.mimeType || ''));
  assert.deepStrictEqual(folders.map(c => c.body.name), ['ARsitu Collect', 'Survei Gizi']);
  assert.ok(await I.ready(r.url));
});

test('install reuses the ARsitu Collect folder, honours a picked folder, and explains a disabled Apps Script API', async () => {
  let s = setup({ rootExists: true });
  await s.I.install({ id: 'p1', name: 'A' });
  assert.strictEqual(s.calls.filter(c => c.body && c.body.name === 'ARsitu Collect').length, 0);
  s = setup();
  await s.I.install({ id: 'p1', name: 'A' }, { folderId: 'PICKED' });
  assert.strictEqual(s.calls.find(c => c.body && /spreadsheet/.test(c.body.mimeType || '')).body.parents[0], 'PICKED');
  s = setup({ apiOff: true });
  await assert.rejects(s.I.install({ id: 'p1', name: 'A' }), /SCRIPT_API_OFF/);
});

test('update pushes new code and moves the existing web-app deployment to the new version (same URL)', async () => {
  const { I, calls } = setup();
  const r = await I.update('SCRIPT1');
  assert.strictEqual(r.url, 'https://script.google.com/macros/s/DEP1/exec');
  const put = calls.find(c => /deployments\/DEP1$/.test(c.url));
  assert.strictEqual(put.method, 'PUT'); assert.strictEqual(put.body.deploymentConfig.versionNumber, 3);
});
