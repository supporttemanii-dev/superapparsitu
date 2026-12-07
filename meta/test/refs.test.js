'use strict';
// Reference parsers, deduplication and local relevance ranking of ARsitu Meta.
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../js/refs.js');
const AI = require('../js/ai.js');

test('RIS: authors, year, DOI, abstract and keywords', () => {
  const ris = [
    'TY  - JOUR', 'TI  - Exercise and blood pressure', 'AU  - Putri, R', 'AU  - Kim, S', 'PY  - 2020///',
    'JO  - Journal of Hypertension', 'VL  - 12', 'IS  - 3', 'SP  - 101', 'EP  - 110', 'DO  - https://doi.org/10.1000/ABC.1.',
    'AB  - Background: a trial.', 'KW  - exercise', 'KW  - hypertension', 'ER  - ', '',
    'TY  - JOUR', 'T1  - Second record', 'A1  - Lee, J', 'Y1  - 2019', 'ER  - '
  ].join('\r\n');
  const out = R.parse('lib.ris', ris);
  assert.equal(out.format, 'ris');
  assert.equal(out.records.length, 2);
  const a = out.records[0];
  assert.equal(a.judul, 'Exercise and blood pressure');
  assert.match(a.penulis, /Putri, R; Kim, S/);
  assert.equal(String(a.tahun), '2020');
  assert.equal(R.normDoi(a.doi), '10.1000/abc.1');
  assert.match(a.halaman, /101/);
  assert.match(a.kata_kunci, /exercise/);
  assert.equal(String(out.records[1].tahun), '2019');
});

test('PubMed MEDLINE format: PMID, continuation lines, AID doi', () => {
  const txt = [
    'PMID- 12345678', 'TI  - Walking groups and blood pressure among older', '      adults with hypertension.',
    'AB  - Objective: to test walking groups.', 'FAU - Wibowo, Adi', 'AU  - Wibowo A', 'FAU - Sari, Dewi', 'AU  - Sari D',
    'DP  - 2021 Mar', 'TA  - BMC Public Health', 'AID - 10.1186/s12889-021-0001 [doi]', '',
    'PMID- 87654321', 'TI  - Another trial.', 'DP  - 2018', ''
  ].join('\n');
  const out = R.parse('pubmed.txt', txt);
  assert.equal(out.format, 'medline');
  assert.equal(out.records.length, 2);
  const a = out.records[0];
  assert.equal(String(a.pmid), '12345678');
  assert.match(a.judul, /older adults with hypertension/);
  assert.equal(String(a.tahun), '2021');
  assert.equal(R.normDoi(a.doi), '10.1186/s12889-021-0001');
  assert.match(a.penulis, /Wibowo/);
});

test('BibTeX and CSV', () => {
  const bib = '@article{putri2020,\n  title = {Home-based {Exercise} versus usual care},\n  author = {Putri, R. and Kim, S.},\n  year = {2020},\n  journal = {J Hyp},\n  doi = {10.1/xyz}\n}\n@inproceedings{x, title="Conference paper", year=2017}';
  const b = R.parse('refs.bib', bib);
  assert.equal(b.format, 'bibtex');
  assert.equal(b.records.length, 2);
  assert.equal(b.records[0].judul, 'Home-based Exercise versus usual care');
  assert.match(b.records[0].penulis, /Putri, R\.; Kim, S\./);
  const csv = 'Title,Authors,Year,DOI,Abstract\n"Trial one, with comma","Lee, J",2015,10.2/aa,"Line ""quoted"""\nTrial two,,2016,,\n';
  const c = R.parse('export.csv', csv);
  assert.equal(c.format, 'csv');
  assert.equal(c.records.length, 2);
  assert.equal(c.records[0].judul, 'Trial one, with comma');
  assert.equal(c.records[0].abstrak, 'Line "quoted"');
  assert.equal(String(c.records[1].tahun), '2016');
});

test('deduplication: DOI, PMID and near-identical titles; distinct papers are kept', () => {
  const refs = [
    { id: 'r1', judul: 'Exercise and blood pressure: a randomised trial', penulis: 'Putri, R', tahun: 2020, doi: '10.1000/abc' },
    { id: 'r2', judul: 'Exercise and Blood Pressure - A Randomized Trial.', penulis: 'Putri R', tahun: 2020, doi: 'https://doi.org/10.1000/ABC' },
    { id: 'r3', judul: 'Walking groups for older adults', penulis: 'Wibowo, A', tahun: 2021, pmid: '111' },
    { id: 'r4', judul: 'Walking groups among older adults', penulis: 'Wibowo A', tahun: 2021, pmid: '111' },
    { id: 'r5', judul: 'Exercise and blood pressure: a randomized trial', penulis: 'Putri, R', tahun: 2020 },
    { id: 'r6', judul: 'Salt reduction and stroke', penulis: 'Lee, J', tahun: 2019 },
    { id: 'r7', judul: 'Dietary salt reduction and stroke outcomes', penulis: 'Chen, L', tahun: 2012 }
  ];
  const d = R.findDuplicates(refs);
  const dupIds = d.map((x) => x.id).sort();
  assert.deepEqual(dupIds, ['r2', 'r4', 'r5']);
  d.forEach((x) => assert.ok(x.of === 'r1' || x.of === 'r3', 'kept record is the earlier one'));
  assert.ok(d.find((x) => x.id === 'r2').sure);
  assert.ok(R.dice('abc def', 'abc def') === 1);
  assert.equal(R.labels([{ id: 'a', penulis: 'Putri, R', tahun: 2020 }, { id: 'b', penulis: 'Putri, S', tahun: 2020 }]).b, 'Putri 2020b');
});

test('RIS and CSV export round trip', () => {
  const refs = [{ id: 'x', judul: 'A "quoted" title', penulis: 'Putri, R; Kim, S', tahun: 2020, doi: '10.1/q', abstrak: 'Text' }];
  const back = R.parse('again.ris', R.toRIS(refs)).records[0];
  assert.equal(back.judul, refs[0].judul);
  assert.match(back.penulis, /Kim, S/);
  const csv = R.toCSV(refs, [['judul', 'Title'], [(r) => r.tahun, 'Year']]);
  assert.match(csv, /"A ""quoted"" title",2020/);
});

test('relevance ranking learns from decisions', () => {
  const inc = (i) => ({ id: 'i' + i, judul: 'Aerobic exercise training lowers systolic blood pressure ' + i, abstrak: 'randomized trial hypertension exercise' });
  const exc = (i) => ({ id: 'e' + i, judul: 'Rat model of kidney injury ' + i, abstrak: 'animal study mice protocol' });
  const refs = [];
  for (let i = 0; i < 6; i++) { refs.push(inc(i)); refs.push(exc(i)); }
  refs.push({ id: 'newInc', judul: 'Exercise programme and blood pressure in adults with hypertension', abstrak: 'randomized' });
  refs.push({ id: 'newExc', judul: 'Kidney injury in mice', abstrak: 'animal protocol' });
  const labels = {};
  for (let i = 0; i < 6; i++) { labels['i' + i] = 1; labels['e' + i] = 0; }
  const r = AI.rank(refs, labels, {});
  assert.ok(r.trained);
  assert.ok(r.scores.newInc > r.scores.newExc);
  const cold = AI.rank(refs.slice(-2), {}, { criteria: 'exercise blood pressure hypertension adults' });
  assert.ok(!cold.trained);
  assert.ok(cold.scores.newInc > cold.scores.newExc);
});
