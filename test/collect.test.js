// ARsitu Collect: form engine (skip logic, calculations, validation) and the data/export helpers.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function load() {
  const ctx = { ARSITU: { lang: () => 'id', L: (a) => a }, console };
  vm.createContext(ctx);
  ['engine.js', 'templates.js', 'data.js'].forEach(f => {
    let code = fs.readFileSync(path.join(__dirname, '..', 'collect', 'js', f), 'utf8');
    code = code.replace(/^const (\w+) = /m, 'var $1 = this.$1 = ');
    vm.runInContext('var L = (a, b) => a; var fmt = { today: () => "2026-12-04", n: x => String(x) };\n' + code, ctx);
  });
  return ctx;
}

const J = x => JSON.parse(JSON.stringify(x));
test('engine: show-if, jumps, end survey, calculations, validation', () => {
  const { Engine: E } = load();
  const form = { pertanyaan: [
    { id: 'umur', tipe: 'angka', label: 'Umur', wajib: true, min: 0, max: 120, akhiri: { gabung: 'dan', syarat: [{ q: 'umur', op: '<', v: 15 }], pesan: 'Bukan sasaran' } },
    { id: 'jk', tipe: 'pilihan', label: 'JK', wajib: true, opsi: [{ v: '1', l: 'L', lompat: 'h_akhir' }, { v: '2', l: 'P' }] },
    { id: 'h2', tipe: 'halaman', label: 'Kehamilan' },
    { id: 'hamil', tipe: 'ya_tidak', label: 'Hamil?', wajib: true },
    { id: 'h_akhir', tipe: 'halaman', label: 'Ukur' },
    { id: 'bb', tipe: 'desimal', label: 'BB' }, { id: 'tb', tipe: 'desimal', label: 'TB' },
    { id: 'imt', tipe: 'hitung', rumus: 'bulat(bb / ((tb/100)*(tb/100)), 1)' }] };
  const ctx = E.buatKonteks({ ts: '2026-12-04T10:00:00Z' });
  assert.ok(E.alur(form, { umur: 10 }, ctx).ended, 'screening ends the survey');
  const male = E.alur(form, { umur: 30, jk: '1' }, ctx);
  assert.deepStrictEqual(J(male.path.map(i => male.pages[i].id)), ['_awal', 'h_akhir'], 'men skip the pregnancy section');
  assert.deepStrictEqual(J(E.validate(form, { umur: 30, jk: '2' }, { ctx })), { hamil: 'Wajib diisi' });
  assert.deepStrictEqual(J(E.validate(form, { umur: 30, jk: '1' }, { ctx })), {});
  assert.strictEqual(E.bersihkan(form, { umur: 30, jk: '1', hamil: '1', bb: 60, tb: 160 }, ctx).imt, 23.4);
  assert.strictEqual(E.bersihkan(form, { umur: 30, jk: '1', hamil: '1' }, ctx).hamil, undefined, 'answers on skipped pages are dropped');
  assert.ok(E.validate(form, { umur: 200, jk: '1' }, { ctx }).umur);
  assert.throws(() => E.parseRumus('1 +'));
});

test('templates pass the logic checker; data export uses codes, labels and matrix columns', () => {
  const { Engine: E, Templates: T, Data: D } = load();
  T.list().forEach(t => assert.strictEqual(E.periksaLogika(T.get(t.id)).filter(x => x.jenis === 'galat').length, 0, t.id));
  const form = T.get('kepuasan');
  const rows = [{ _uuid: 'a', _dikirim: '2026-12-04', kepuasan_umum: 4, aspek__1: '3', aspek__2: '4', nps: 9, saran: 'ok, "bagus"' }];
  const code = D.toCSV(form, rows, 'code'), lab = D.toCSV(form, rows, 'label');
  assert.ok(code.split('\r\n')[0].includes('aspek__1') && code.includes(',4,3,4,,,9,'));
  assert.ok(lab.includes('Baik') && lab.includes('Sangat baik'));
  assert.ok(code.includes('"ok, ""bagus"""'), 'CSV quoting');
  assert.ok(D.codebook(form).some(r => r[0] === 'aspek__1'));
});
