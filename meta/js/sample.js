/*
 * ARsitu Meta: example review for trying the module. The references and abstracts are fictional teaching material;
 * the BCG table is the classic published data set of 13 BCG vaccine trials (Colditz et al. 1994; dat.bcg in metafor).
 */
const MetaSample = (() => {
  const A = ['Wibowo A', 'Lestari D', 'Santoso B', 'Putri R', 'Nguyen T', 'Garcia M', 'Kim S', 'Rahman F', 'Okafor C', 'Silva P', 'Haddad N', 'Tanaka Y'];
  function ref(i, title, abs, year, journal, extra) {
    return Object.assign({ judul: title, abstrak: abs, penulis: [A[i % A.length], A[(i + 3) % A.length], A[(i + 7) % A.length]].join('; '), tahun: String(year), jurnal: journal, doi: '10.9999/contoh.' + (1000 + i), jenis: 'JOUR' }, extra || {});
  }
  const RCT = (n, wk, d) => `Latar belakang: hipertensi adalah faktor risiko utama penyakit kardiovaskular. Metode: uji acak terkontrol pada ${n} orang dewasa dengan hipertensi tahap 1 yang dialokasikan ke program latihan aerobik ${wk} minggu atau perawatan biasa. Hasil: tekanan darah sistolik turun ${d} mmHg dibanding kontrol. Kesimpulan: latihan aerobik terstruktur menurunkan tekanan darah. (Abstrak fiktif untuk latihan ARsitu Meta.)`;
  function refs() {
    const J = ['Jurnal Kesehatan Contoh', 'Example Journal of Hypertension', 'Contoh Medical Journal', 'Journal of Fictional Cardiology'];
    const list = [
      ref(0, 'Aerobic exercise training and blood pressure in adults with stage 1 hypertension: a randomized controlled trial', RCT(120, 12, 6.1), 2016, J[1]),
      ref(1, 'Program jalan cepat dan tekanan darah pada pekerja kantor dengan hipertensi: uji acak terkontrol', RCT(84, 16, 4.8), 2018, J[0]),
      ref(2, 'Effect of supervised cycling on systolic blood pressure in middle-aged adults: randomized trial', RCT(64, 10, 7.4), 2015, J[3]),
      ref(3, 'Home-based exercise versus usual care for hypertension: a pragmatic randomized controlled trial', RCT(210, 24, 3.2), 2020, J[1]),
      ref(4, 'Isometric handgrip training lowers blood pressure in hypertensive adults: a randomized controlled trial', RCT(48, 8, 8.9), 2017, J[2]),
      ref(5, 'Community walking groups and blood pressure among older adults with hypertension: cluster randomized trial', RCT(300, 26, 2.9), 2021, J[1]),
      ref(6, 'Aquatic exercise and ambulatory blood pressure in obese hypertensive women: a randomized trial', RCT(56, 12, 5.5), 2019, J[3]),
      ref(7, 'High-intensity interval training versus moderate continuous training on blood pressure: randomized controlled trial', RCT(72, 12, 6.8), 2022, J[1]),
      ref(8, 'Exercise training reduces blood pressure in spontaneously hypertensive rats', 'Penelitian pada tikus hipertensif spontan: latihan treadmill delapan minggu menurunkan tekanan darah dan memperbaiki fungsi endotel. (Abstrak fiktif.)', 2014, J[3]),
      ref(9, 'Physical activity and incident hypertension: a prospective cohort study of 12 000 adults', 'Studi kohort prospektif: aktivitas fisik tinggi berhubungan dengan insiden hipertensi yang lebih rendah selama 10 tahun. (Abstrak fiktif.)', 2013, J[0]),
      ref(10, 'Protocol for a randomized trial of yoga for blood pressure control', 'Protokol penelitian tanpa hasil: rancangan uji acak yoga untuk pengendalian tekanan darah. (Abstrak fiktif.)', 2023, J[2]),
      ref(11, 'Dietary sodium reduction and blood pressure: a randomized controlled trial', 'Uji acak pengurangan natrium makanan (bukan intervensi latihan) pada orang dewasa dengan hipertensi. (Abstrak fiktif.)', 2016, J[1]),
      ref(12, 'Resistance training and blood pressure in adults with prehypertension: randomized controlled trial', RCT(90, 12, 4.1), 2018, J[3]),
      ref(13, 'Tai chi and blood pressure in older adults with hypertension: a randomized controlled trial', RCT(150, 24, 5.0), 2020, J[2]),
      ref(14, 'Exercise and blood pressure: an umbrella review of meta-analyses', 'Tinjauan payung atas meta-analisis yang sudah terbit tentang latihan dan tekanan darah. (Abstrak fiktif.)', 2022, J[1]),
      ref(15, 'Mobile app guided exercise for hypertension: randomized trial in primary care', RCT(180, 16, 2.4), 2023, J[0]),
      ref(16, 'Aerobic exercise training and blood pressure in adults with stage 1 hypertension: a randomized controlled trial.', RCT(120, 12, 6.1), 2016, J[1], { doi: '10.9999/contoh.1000' }),
      ref(17, 'Program jalan cepat dan tekanan darah pada pekerja kantor dengan hipertensi: uji acak terkontrol', RCT(84, 16, 4.8), 2018, J[0], { doi: '' })
    ];
    return list;
  }
  // extraction (mean, SD, n) for the included trials: systolic blood pressure at the end of the intervention
  const SBP = { 0: [134.2, 11.8, 60, 140.3, 12.1, 60, 12, 'Indonesia'], 1: [136.1, 12.9, 42, 140.9, 13.4, 42, 16, 'Indonesia'], 2: [131.5, 10.2, 32, 138.9, 11.0, 32, 10, 'Brazil'], 3: [138.4, 14.6, 105, 141.6, 14.1, 105, 24, 'United Kingdom'],
    4: [129.8, 9.7, 24, 138.7, 10.4, 24, 8, 'Japan'], 5: [139.9, 15.2, 150, 142.8, 15.0, 150, 26, 'Indonesia'], 6: [133.7, 12.4, 28, 139.2, 12.0, 28, 12, 'Brazil'], 7: [132.0, 11.1, 36, 138.8, 11.5, 36, 12, 'Korea'],
    12: [134.9, 12.0, 45, 139.0, 12.3, 45, 12, 'Nigeria'], 13: [135.2, 13.1, 75, 140.2, 13.6, 75, 24, 'China'], 15: [140.1, 14.0, 90, 142.5, 14.4, 90, 16, 'Indonesia'] };
  const BCG = [['Aronson', 1948, 4, 123, 11, 139], ['Ferguson & Simes', 1949, 6, 306, 29, 303], ['Rosenthal et al', 1960, 3, 231, 11, 220], ['Hart & Sutherland', 1977, 62, 13598, 248, 12867], ['Frimodt-Moller et al', 1973, 33, 5069, 47, 5808], ['Stein & Aronson', 1953, 180, 1541, 372, 1451],
    ['Vandiviere et al', 1973, 8, 2545, 10, 629], ['TPT Madras', 1980, 505, 88391, 499, 88391], ['Coetzee & Berjak', 1968, 29, 7499, 45, 7277], ['Rosenthal et al', 1961, 17, 1716, 65, 1665], ['Comstock et al', 1974, 186, 50634, 141, 27338], ['Comstock & Webster', 1969, 5, 2498, 3, 2341], ['Comstock et al', 1976, 27, 16913, 29, 17854]];
  const LAT = [44, 55, 42, 52, 13, 44, 19, 13, 27, 42, 18, 33, 33];

  async function create() {
    const p = await Backend.createLocal(L('Contoh: latihan fisik dan tekanan darah', 'Example: exercise and blood pressure'), L('Review latihan dengan data fiktif', 'Practice review with fictional data'));
    const be = await Backend.open(p), call = be.call;
    await call('settingsSave', { key: 'protocol', value: { title: L('Latihan fisik untuk menurunkan tekanan darah pada orang dewasa dengan hipertensi', 'Physical exercise to lower blood pressure in adults with hypertension'), question: L('Apakah program latihan fisik terstruktur menurunkan tekanan darah sistolik dibanding perawatan biasa pada orang dewasa dengan hipertensi?', 'Do structured exercise programmes lower systolic blood pressure compared with usual care in adults with hypertension?'),
      p: L('Orang dewasa dengan hipertensi atau prehipertensi', 'Adults with hypertension or prehypertension'), i: L('Program latihan fisik terstruktur minimal 8 minggu', 'Structured exercise programme of at least 8 weeks'), c: L('Perawatan biasa atau tanpa latihan', 'Usual care or no exercise'), o: L('Tekanan darah sistolik (mmHg)', 'Systolic blood pressure (mmHg)'),
      include: L('Uji acak terkontrol pada manusia dewasa; intervensi latihan fisik; melaporkan tekanan darah sistolik.', 'Randomised controlled trials in adults; exercise interventions; reporting systolic blood pressure.'), exclude: L('Studi hewan, studi observasional, protokol tanpa hasil, review, intervensi non-latihan.', 'Animal studies, observational studies, protocols without results, reviews, non-exercise interventions.'), registration: 'CRD420260000000 (' + L('contoh', 'example') + ')', design: 'rct' } });
    await call('settingsSave', { key: 'screening', value: { reviewersTA: 1, reviewersFT: 1, reasons: MetaTools.REASONS.map(r => L(r[0], r[1])), include: ['randomized', 'randomised', 'acak', 'hypertension', 'hipertensi', 'exercise', 'latihan'], exclude: ['rats', 'tikus', 'protocol', 'protokol', 'cohort', 'kohort', 'review'] } });
    const outcome = { id: 'osbp', name: L('Tekanan darah sistolik', 'Systolic blood pressure'), kind: 'continuous', measure: 'MD', time: L('akhir intervensi', 'end of intervention'), lowerBetter: true, labelI: L('Latihan', 'Exercise'), labelC: L('Kontrol', 'Control') };
    await call('settingsSave', { key: 'outcomes', value: [outcome] });
    const R = refs(), j = await call('import', { source: 'PubMed/MEDLINE', file: 'contoh_pubmed.nbib', query: '("hypertension"[MeSH] OR "high blood pressure") AND ("exercise"[MeSH]) AND randomized controlled trial[pt]', searchDate: new Date().toISOString().slice(0, 10), records: R.slice(0, 16) });
    const j2 = await call('import', { source: 'Scopus', file: 'contoh_scopus.ris', records: R.slice(16) });
    const ids = j.ids.concat(j2.ids);
    await call('duplicates', { pairs: [{ id: ids[16], of: ids[0] }, { id: ids[17], of: ids[1] }] });
    // screening decisions: included trials, excluded at title/abstract, one excluded at full text
    const exTA = [8, 9, 10, 11, 14], exFT = { 6: L('Hasil (outcome) tidak sesuai', 'Wrong outcomes') };
    for (let i = 0; i < 16; i++) {
      if (exTA.indexOf(i) >= 0) { await call('vote', { id: ids[i], stage: 'ta', decision: 'exclude' }); continue; }
      await call('vote', { id: ids[i], stage: 'ta', decision: i === 15 ? 'maybe' : 'include' });
      if (exFT[i]) await call('vote', { id: ids[i], stage: 'ft', decision: 'exclude', reason: exFT[i] });
      else if (i !== 13) await call('vote', { id: ids[i], stage: 'ft', decision: 'include' });
    }
    // extraction and risk of bias for the included trials (13 is left in full-text screening for practice)
    for (const k of Object.keys(SBP)) {
      const i = Number(k); if (exFT[i] || i === 13) continue;
      const s = SBP[i];
      await call('extractSave', { id: ids[i], status: 'done', data: { f: { country: s[7], design: 'RCT', n: s[2] + s[5], duration: s[6], intervention: L('Latihan aerobik terstruktur', 'Structured aerobic exercise'), comparator: L('Perawatan biasa', 'Usual care') }, o: { osbp: [{ m1: s[0], sd1: s[1], n1: s[2], m2: s[3], sd2: s[4], n2: s[5], group: s[6] >= 16 ? '>= 16 ' + L('minggu', 'weeks') : '< 16 ' + L('minggu', 'weeks') }] } } });
      const jj = ['low', 'low', 'some', 'low', i % 3 ? 'low' : 'some'];
      if (i === 5) jj[1] = 'high';
      await call('robSave', { id: ids[i], tool: 'rob2', data: { j: { d1: jj[0], d2: jj[1], d3: jj[2], d4: jj[3], d5: jj[4] }, s: {} } });
    }
    await call('settingsSave', { key: 'analyses', value: { saved: { osbp: { measure: 'MD', model: 'random', method: 'REML', hksj: false, level: 0.95, subgroup: '', mods: [] } }, datasets: [
      { id: 'bcg', name: L('Contoh: vaksin BCG dan tuberkulosis (Colditz 1994)', 'Example: BCG vaccine and tuberculosis (Colditz 1994)'), kind: 'binary', measure: 'RR', rows: BCG.map((b, i) => ({ label: b[0] + ' ' + b[1], year: b[1], e1: b[2], n1: b[3], e2: b[4], n2: b[5], group: LAT[i] >= 33 ? L('lintang >= 33', 'latitude >= 33') : L('lintang < 33', 'latitude < 33'), mods: { [L('Lintang', 'Latitude')]: LAT[i] } })) },
      { id: 'dta', name: L('Contoh: akurasi diagnostik (fiktif)', 'Example: diagnostic accuracy (fictional)'), kind: 'dta', measure: 'DTA', rows: [[45, 12, 5, 88], [30, 41, 10, 119], [62, 9, 8, 71], [25, 6, 25, 104], [80, 52, 12, 156], [18, 4, 9, 61], [55, 40, 9, 96], [40, 3, 24, 103], [33, 30, 3, 64], [70, 10, 30, 200], [21, 14, 2, 50]].map((r, i) => ({ label: 'Studi ' + String.fromCharCode(65 + i), tp: r[0], fp: r[1], fn: r[2], tn: r[3] })) },
      { id: 'nma', name: L('Contoh: network meta-analysis (fiktif)', 'Example: network meta-analysis (fictional)'), kind: 'nma_binary', measure: 'OR', rows: [['S1', 'Plasebo', 9, 140], ['S1', 'Obat A', 23, 140], ['S2', 'Plasebo', 75, 731], ['S2', 'Obat B', 363, 714], ['S3', 'Plasebo', 2, 106], ['S3', 'Obat B', 9, 205], ['S4', 'Obat A', 11, 78], ['S4', 'Obat B', 12, 85], ['S5', 'Plasebo', 58, 549], ['S5', 'Konseling', 237, 1561], ['S6', 'Obat A', 20, 49], ['S6', 'Konseling', 16, 43], ['S7', 'Plasebo', 0, 33], ['S7', 'Obat A', 9, 48], ['S8', 'Obat B', 3, 100], ['S8', 'Konseling', 31, 98], ['S9', 'Plasebo', 10, 120], ['S9', 'Obat A', 18, 118], ['S9', 'Obat B', 24, 121], ['S10', 'Obat B', 41, 250], ['S10', 'Konseling', 52, 246]].map(r => ({ study: r[0], treatment: r[1], e: r[2], n: r[3] })) }
    ] } });
    return p;
  }
  return { create, refs };
})();
