/*
 * ARsitu Meta: built-in definitions. Risk-of-bias tools, PRISMA 2020 checklist, GRADE domains, default exclusion reasons
 * and the default data extraction form. Item texts are short paraphrases for orientation; reviewers should use the
 * official guidance documents of each tool (cited in the app) when judging.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MetaTools = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var J3 = [['low', 'Rendah', 'Low'], ['some', 'Ada kekhawatiran', 'Some concerns'], ['high', 'Tinggi', 'High']];
  var J5 = [['low', 'Rendah', 'Low'], ['moderate', 'Sedang', 'Moderate'], ['serious', 'Serius', 'Serious'], ['critical', 'Kritis', 'Critical'], ['ni', 'Tidak ada informasi', 'No information']];
  var JQ = [['low', 'Rendah', 'Low'], ['high', 'Tinggi', 'High'], ['unclear', 'Tidak jelas', 'Unclear']];
  var JY = [['yes', 'Ya', 'Yes'], ['no', 'Tidak', 'No'], ['unclear', 'Tidak jelas', 'Unclear'], ['na', 'Tidak berlaku', 'Not applicable']];
  var JS = [['1', 'Bintang', 'Star'], ['0', 'Tanpa bintang', 'No star']];
  var JS2 = [['2', '2 bintang', '2 stars'], ['1', '1 bintang', '1 star'], ['0', 'Tanpa bintang', 'No star']];
  function d(id, idn, en, scale, hint) { return { id: id, id_: idn, en: en, scale: scale, hint: hint || null }; }

  var ROB = {
    rob2: {
      name: 'RoB 2', full: ['Cochrane RoB 2 (uji acak)', 'Cochrane RoB 2 (randomised trials)'], ref: 'Sterne JAC, et al. BMJ 2019;366:l4898',
      kind: 'domains', scale: J3,
      domains: [
        d('d1', 'Proses randomisasi', 'Randomisation process', J3, ['Apakah urutan alokasi acak dan tersembunyi? Apakah ada perbedaan awal yang mengarah ke masalah randomisasi?', 'Was the allocation sequence random and concealed? Do baseline differences suggest a problem with randomisation?']),
        d('d2', 'Penyimpangan dari intervensi yang direncanakan', 'Deviations from intended interventions', J3, ['Apakah peserta dan pemberi intervensi mengetahui alokasi? Adakah penyimpangan karena konteks uji, dan apakah analisis sesuai (mis. ITT)?', 'Were participants and carers aware of the allocation? Were there deviations because of the trial context, and was the analysis appropriate (e.g. ITT)?']),
        d('d3', 'Data hasil yang hilang', 'Missing outcome data', J3, ['Apakah data hasil tersedia untuk (hampir) semua peserta? Bila tidak, mungkinkah kehilangan bergantung pada nilai sebenarnya?', 'Were outcome data available for (nearly) all participants? If not, could missingness depend on the true value?']),
        d('d4', 'Pengukuran hasil', 'Measurement of the outcome', J3, ['Apakah cara pengukuran tepat dan sama antarkelompok? Apakah penilai mengetahui intervensi dan dapat memengaruhi penilaian?', 'Was the measurement method appropriate and the same across groups? Were assessors aware of the intervention, and could that influence the assessment?']),
        d('d5', 'Pemilihan hasil yang dilaporkan', 'Selection of the reported result', J3, ['Apakah analisis sesuai rencana yang ditetapkan sebelum data terbuka? Mungkinkah hasil dipilih dari beberapa pengukuran atau analisis?', 'Was the analysis in line with a pre-specified plan? Could the result have been selected from multiple measurements or analyses?'])
      ],
      overall: function (j) { var v = Object.keys(j).map(function (k) { return j[k]; }).filter(Boolean); if (!v.length) return ''; if (v.indexOf('high') >= 0) return 'high'; if (v.indexOf('some') >= 0) return 'some'; return v.length === 5 ? 'low' : ''; }
    },
    robinsi: {
      name: 'ROBINS-I', full: ['ROBINS-I (studi intervensi non-acak)', 'ROBINS-I (non-randomised studies of interventions)'], ref: 'Sterne JA, et al. BMJ 2016;355:i4919',
      kind: 'domains', scale: J5,
      domains: [
        d('d1', 'Perancu (confounding)', 'Confounding', J5), d('d2', 'Seleksi peserta', 'Selection of participants', J5), d('d3', 'Klasifikasi intervensi', 'Classification of interventions', J5),
        d('d4', 'Penyimpangan dari intervensi', 'Deviations from intended interventions', J5), d('d5', 'Data yang hilang', 'Missing data', J5), d('d6', 'Pengukuran hasil', 'Measurement of outcomes', J5),
        d('d7', 'Pemilihan hasil yang dilaporkan', 'Selection of the reported result', J5)
      ],
      overall: function (j) { var order = ['critical', 'serious', 'moderate', 'low'], v = Object.keys(j).map(function (k) { return j[k]; }).filter(Boolean); if (!v.length) return ''; for (var i = 0; i < order.length; i++) if (v.indexOf(order[i]) >= 0) return order[i]; return 'ni'; }
    },
    quadas2: {
      name: 'QUADAS-2', full: ['QUADAS-2 (akurasi uji diagnostik)', 'QUADAS-2 (diagnostic accuracy)'], ref: 'Whiting PF, et al. Ann Intern Med 2011;155:529-36',
      kind: 'domains', scale: JQ,
      domains: [
        d('ps', 'Seleksi pasien: risiko bias', 'Patient selection: risk of bias', JQ), d('it', 'Uji indeks: risiko bias', 'Index test: risk of bias', JQ),
        d('rs', 'Standar rujukan: risiko bias', 'Reference standard: risk of bias', JQ), d('ft', 'Alur dan waktu: risiko bias', 'Flow and timing: risk of bias', JQ),
        d('psa', 'Seleksi pasien: kesesuaian', 'Patient selection: applicability', JQ), d('ita', 'Uji indeks: kesesuaian', 'Index test: applicability', JQ), d('rsa', 'Standar rujukan: kesesuaian', 'Reference standard: applicability', JQ)
      ],
      overall: function (j) { var v = ['ps', 'it', 'rs', 'ft'].map(function (k) { return j[k]; }).filter(Boolean); if (!v.length) return ''; if (v.indexOf('high') >= 0) return 'high'; if (v.indexOf('unclear') >= 0) return 'unclear'; return v.length === 4 ? 'low' : ''; }
    },
    nos_cohort: {
      name: 'NOS kohort', full: ['Newcastle-Ottawa Scale (kohort)', 'Newcastle-Ottawa Scale (cohort)'], ref: 'Wells GA, et al. Newcastle-Ottawa Scale, Ottawa Hospital Research Institute',
      kind: 'stars',
      domains: [
        d('s1', 'Seleksi: keterwakilan kohort terpapar', 'Selection: representativeness of the exposed cohort', JS), d('s2', 'Seleksi: pemilihan kohort tidak terpapar', 'Selection: selection of the non-exposed cohort', JS),
        d('s3', 'Seleksi: penentuan paparan', 'Selection: ascertainment of exposure', JS), d('s4', 'Seleksi: hasil belum ada di awal studi', 'Selection: outcome not present at start', JS),
        d('c1', 'Keterbandingan: kontrol perancu', 'Comparability: control for confounders', JS2),
        d('o1', 'Hasil: penilaian hasil', 'Outcome: assessment of outcome', JS), d('o2', 'Hasil: lama tindak lanjut cukup', 'Outcome: follow-up long enough', JS), d('o3', 'Hasil: kelengkapan tindak lanjut', 'Outcome: adequacy of follow-up', JS)
      ],
      overall: nosOverall(['s1', 's2', 's3', 's4'], ['c1'], ['o1', 'o2', 'o3'])
    },
    nos_cc: {
      name: 'NOS kasus-kontrol', full: ['Newcastle-Ottawa Scale (kasus-kontrol)', 'Newcastle-Ottawa Scale (case-control)'], ref: 'Wells GA, et al. Newcastle-Ottawa Scale, Ottawa Hospital Research Institute',
      kind: 'stars',
      domains: [
        d('s1', 'Seleksi: definisi kasus memadai', 'Selection: adequate case definition', JS), d('s2', 'Seleksi: keterwakilan kasus', 'Selection: representativeness of cases', JS),
        d('s3', 'Seleksi: pemilihan kontrol', 'Selection: selection of controls', JS), d('s4', 'Seleksi: definisi kontrol', 'Selection: definition of controls', JS),
        d('c1', 'Keterbandingan: kontrol perancu', 'Comparability: control for confounders', JS2),
        d('e1', 'Paparan: penentuan paparan', 'Exposure: ascertainment of exposure', JS), d('e2', 'Paparan: metode sama untuk kasus dan kontrol', 'Exposure: same method for cases and controls', JS), d('e3', 'Paparan: angka tidak merespons', 'Exposure: non-response rate', JS)
      ],
      overall: nosOverall(['s1', 's2', 's3', 's4'], ['c1'], ['e1', 'e2', 'e3'])
    },
    jbi_cs: {
      name: 'JBI potong lintang', full: ['JBI: studi potong lintang analitik', 'JBI: analytical cross-sectional studies'], ref: 'Moola S, et al. JBI Manual for Evidence Synthesis, chapter 7',
      kind: 'checklist', scale: JY,
      domains: [
        d('q1', 'Kriteria inklusi sampel jelas', 'Inclusion criteria clearly defined', JY), d('q2', 'Subjek dan setting dijelaskan rinci', 'Subjects and setting described in detail', JY),
        d('q3', 'Paparan diukur secara valid dan andal', 'Exposure measured validly and reliably', JY), d('q4', 'Kriteria baku untuk mengukur kondisi', 'Objective, standard criteria for the condition', JY),
        d('q5', 'Faktor perancu diidentifikasi', 'Confounders identified', JY), d('q6', 'Strategi menangani perancu', 'Strategies to deal with confounders', JY),
        d('q7', 'Hasil diukur secara valid dan andal', 'Outcomes measured validly and reliably', JY), d('q8', 'Analisis statistik tepat', 'Appropriate statistical analysis', JY)
      ],
      overall: jbiOverall
    },
    jbi_prev: {
      name: 'JBI prevalensi', full: ['JBI: studi prevalensi', 'JBI: prevalence studies'], ref: 'Munn Z, et al. Int J Health Policy Manag 2014;3:123-8',
      kind: 'checklist', scale: JY,
      domains: [
        d('q1', 'Kerangka sampel sesuai populasi sasaran', 'Sample frame appropriate to the target population', JY), d('q2', 'Cara pengambilan sampel tepat', 'Participants sampled appropriately', JY),
        d('q3', 'Besar sampel memadai', 'Adequate sample size', JY), d('q4', 'Subjek dan setting dijelaskan rinci', 'Subjects and setting described in detail', JY),
        d('q5', 'Analisis mencakup sampel secara memadai', 'Analysis with sufficient coverage of the sample', JY), d('q6', 'Metode valid untuk mengidentifikasi kondisi', 'Valid methods to identify the condition', JY),
        d('q7', 'Kondisi diukur standar dan andal untuk semua peserta', 'Condition measured in a standard, reliable way for all', JY), d('q8', 'Analisis statistik tepat', 'Appropriate statistical analysis', JY),
        d('q9', 'Angka respons memadai, atau rendahnya respons ditangani', 'Adequate response rate, or low response managed', JY)
      ],
      overall: jbiOverall
    },
    jbi_cohort: {
      name: 'JBI kohort', full: ['JBI: studi kohort', 'JBI: cohort studies'], ref: 'Moola S, et al. JBI Manual for Evidence Synthesis, chapter 7',
      kind: 'checklist', scale: JY,
      domains: [
        d('q1', 'Kelompok serupa dan dari populasi yang sama', 'Groups similar and recruited from the same population', JY), d('q2', 'Paparan diukur serupa pada kedua kelompok', 'Exposures measured similarly in both groups', JY),
        d('q3', 'Paparan diukur secara valid dan andal', 'Exposure measured validly and reliably', JY), d('q4', 'Faktor perancu diidentifikasi', 'Confounders identified', JY),
        d('q5', 'Strategi menangani perancu', 'Strategies to deal with confounders', JY), d('q6', 'Peserta bebas dari hasil di awal', 'Participants free of the outcome at the start', JY),
        d('q7', 'Hasil diukur secara valid dan andal', 'Outcomes measured validly and reliably', JY), d('q8', 'Waktu tindak lanjut dilaporkan dan cukup', 'Follow-up time reported and sufficient', JY),
        d('q9', 'Tindak lanjut lengkap, atau alasan dijelaskan', 'Follow-up complete, or reasons described', JY), d('q10', 'Strategi menangani tindak lanjut tidak lengkap', 'Strategies for incomplete follow-up', JY),
        d('q11', 'Analisis statistik tepat', 'Appropriate statistical analysis', JY)
      ],
      overall: jbiOverall
    }
  };
  function nosOverall(sel, comp, out) {
    return function (j) {
      var n = function (ids) { return ids.reduce(function (s, k) { return s + (Number(j[k]) || 0); }, 0); };
      var all = sel.concat(comp, out).filter(function (k) { return j[k] !== undefined && j[k] !== ''; });
      if (all.length < sel.length + comp.length + out.length) return '';
      var s = n(sel), c = n(comp), o = n(out);
      if (s >= 3 && c >= 1 && o >= 2) return 'good';
      if (s === 2 && c >= 1 && o >= 2) return 'fair';
      return 'poor';
    };
  }
  function jbiOverall(j) {
    var v = Object.keys(j).map(function (k) { return j[k]; }).filter(Boolean); if (!v.length) return '';
    var yes = v.filter(function (x) { return x === 'yes'; }).length, app = v.filter(function (x) { return x !== 'na'; }).length;
    var r = app ? yes / app : 0; return r >= 0.7 ? 'low' : r >= 0.5 ? 'moderate' : 'high';
  }
  // colours and labels of every judgement value used in the plots
  var JUDGE = {
    low: ['#2E9E5B', 'Rendah', 'Low', '+'], some: ['#E3B341', 'Ada kekhawatiran', 'Some concerns', '?'], high: ['#C8413A', 'Tinggi', 'High', '-'],
    moderate: ['#E3B341', 'Sedang', 'Moderate', '?'], serious: ['#D97A2B', 'Serius', 'Serious', '-'], critical: ['#8E1F1A', 'Kritis', 'Critical', '!'], ni: ['#9AA5AE', 'Tidak ada informasi', 'No information', ' '],
    unclear: ['#E3B341', 'Tidak jelas', 'Unclear', '?'], yes: ['#2E9E5B', 'Ya', 'Yes', '+'], no: ['#C8413A', 'Tidak', 'No', '-'], na: ['#9AA5AE', 'Tidak berlaku', 'N/A', ' '],
    good: ['#2E9E5B', 'Baik', 'Good', '+'], fair: ['#E3B341', 'Cukup', 'Fair', '?'], poor: ['#C8413A', 'Buruk', 'Poor', '-'],
    '2': ['#2E9E5B', '2 bintang', '2 stars', '**'], '1': ['#2E9E5B', 'Bintang', 'Star', '*'], '0': ['#C8413A', 'Tanpa bintang', 'No star', ' ']
  };

  // PRISMA 2020 checklist (Page MJ, et al. BMJ 2021;372:n71). Short paraphrases of each item.
  var PRISMA = [
    ['TITLE', '1', 'Judul', 'Title', 'Sebut sebagai systematic review', 'Identify the report as a systematic review'],
    ['ABSTRACT', '2', 'Abstrak', 'Abstract', 'Abstrak terstruktur sesuai PRISMA 2020 for Abstracts', 'Structured abstract following PRISMA 2020 for Abstracts'],
    ['INTRODUCTION', '3', 'Rasional', 'Rationale', 'Rasional review terhadap pengetahuan yang ada', 'Rationale in the context of existing knowledge'],
    ['INTRODUCTION', '4', 'Tujuan', 'Objectives', 'Tujuan atau pertanyaan yang dijawab review', 'Objectives or questions the review addresses'],
    ['METHODS', '5', 'Kriteria kelayakan', 'Eligibility criteria', 'Kriteria inklusi dan eksklusi serta pengelompokan studi untuk sintesis', 'Inclusion and exclusion criteria and how studies were grouped for synthesis'],
    ['METHODS', '6', 'Sumber informasi', 'Information sources', 'Semua basis data, register, situs, dan sumber lain beserta tanggal pencarian terakhir', 'All databases, registers, websites and other sources with the date last searched'],
    ['METHODS', '7', 'Strategi pencarian', 'Search strategy', 'Strategi pencarian lengkap untuk semua sumber, termasuk filter dan batasan', 'Full search strategies for all sources, including filters and limits'],
    ['METHODS', '8', 'Proses seleksi', 'Selection process', 'Cara menilai kelayakan: jumlah reviewer, independen atau tidak, alat otomasi', 'How eligibility was decided: number of reviewers, independence, automation tools'],
    ['METHODS', '9', 'Proses pengumpulan data', 'Data collection process', 'Cara mengekstraksi data dan mengonfirmasi data dengan peneliti', 'How data were collected and confirmed with investigators'],
    ['METHODS', '10a', 'Item data: hasil', 'Data items: outcomes', 'Daftar dan definisi hasil yang dicari', 'List and define the outcomes sought'],
    ['METHODS', '10b', 'Item data: variabel lain', 'Data items: other variables', 'Variabel lain (peserta, intervensi, pendanaan) dan asumsi untuk data yang hilang', 'Other variables (participants, interventions, funding) and assumptions about missing data'],
    ['METHODS', '11', 'Penilaian risiko bias', 'Study risk of bias assessment', 'Alat yang dipakai, jumlah penilai, dan independensi', 'Tools used, number of assessors and independence'],
    ['METHODS', '12', 'Ukuran efek', 'Effect measures', 'Ukuran efek untuk setiap hasil (mis. RR, MD)', 'Effect measure for each outcome (e.g. RR, MD)'],
    ['METHODS', '13a', 'Metode sintesis: kelayakan', 'Synthesis methods: eligibility', 'Cara menentukan studi yang masuk setiap sintesis', 'How studies were chosen for each synthesis'],
    ['METHODS', '13b', 'Metode sintesis: persiapan data', 'Synthesis methods: preparing data', 'Penanganan data hilang dan konversi data', 'Handling of missing summary statistics and data conversions'],
    ['METHODS', '13c', 'Metode sintesis: tabulasi', 'Synthesis methods: tabulation', 'Cara menyajikan hasil studi dalam tabel dan grafik', 'How results of studies were tabulated or displayed'],
    ['METHODS', '13d', 'Metode sintesis: metode', 'Synthesis methods: methods', 'Metode sintesis, model, estimator heterogenitas, dan perangkat lunak', 'Synthesis method, model, heterogeneity estimator and software'],
    ['METHODS', '13e', 'Metode sintesis: heterogenitas', 'Synthesis methods: heterogeneity', 'Metode mengeksplorasi heterogenitas (subgrup, meta-regresi)', 'Methods to explore heterogeneity (subgroups, meta-regression)'],
    ['METHODS', '13f', 'Metode sintesis: sensitivitas', 'Synthesis methods: sensitivity', 'Analisis sensitivitas untuk menilai kekokohan hasil', 'Sensitivity analyses of the robustness of results'],
    ['METHODS', '14', 'Penilaian bias pelaporan', 'Reporting bias assessment', 'Metode menilai risiko bias karena hasil yang hilang', 'Methods for risk of bias due to missing results'],
    ['METHODS', '15', 'Penilaian kepastian', 'Certainty assessment', 'Metode menilai kepastian bukti (mis. GRADE)', 'Methods for certainty of evidence (e.g. GRADE)'],
    ['RESULTS', '16a', 'Seleksi studi', 'Study selection', 'Hasil pencarian dan seleksi, sebaiknya dengan diagram alur', 'Results of search and selection, ideally with a flow diagram'],
    ['RESULTS', '16b', 'Studi yang dikeluarkan', 'Excluded studies', 'Studi yang tampak memenuhi kriteria tetapi dikeluarkan, beserta alasannya', 'Studies that seemed eligible but were excluded, with reasons'],
    ['RESULTS', '17', 'Karakteristik studi', 'Study characteristics', 'Sitasi dan karakteristik setiap studi', 'Citation and characteristics of each study'],
    ['RESULTS', '18', 'Risiko bias studi', 'Risk of bias in studies', 'Penilaian risiko bias setiap studi', 'Risk of bias assessment of each study'],
    ['RESULTS', '19', 'Hasil studi individual', 'Results of individual studies', 'Statistik ringkas dan estimasi efek per studi', 'Summary statistics and effect estimates for each study'],
    ['RESULTS', '20a', 'Hasil sintesis: karakteristik', 'Results of syntheses: characteristics', 'Ringkasan karakteristik dan risiko bias studi dalam setiap sintesis', 'Characteristics and risk of bias of contributing studies'],
    ['RESULTS', '20b', 'Hasil sintesis: estimasi', 'Results of syntheses: estimates', 'Hasil sintesis dengan presisi dan ukuran heterogenitas', 'Results of syntheses with precision and heterogeneity'],
    ['RESULTS', '20c', 'Hasil sintesis: heterogenitas', 'Results of syntheses: heterogeneity', 'Hasil penelusuran penyebab heterogenitas', 'Results of investigations of heterogeneity'],
    ['RESULTS', '20d', 'Hasil sintesis: sensitivitas', 'Results of syntheses: sensitivity', 'Hasil analisis sensitivitas', 'Results of sensitivity analyses'],
    ['RESULTS', '21', 'Bias pelaporan', 'Reporting biases', 'Penilaian risiko bias karena hasil yang hilang', 'Assessments of risk of bias due to missing results'],
    ['RESULTS', '22', 'Kepastian bukti', 'Certainty of evidence', 'Penilaian kepastian bukti untuk setiap hasil', 'Certainty of evidence for each outcome'],
    ['DISCUSSION', '23a', 'Diskusi: interpretasi', 'Discussion: interpretation', 'Interpretasi umum dalam konteks bukti lain', 'General interpretation in the context of other evidence'],
    ['DISCUSSION', '23b', 'Diskusi: keterbatasan bukti', 'Discussion: limitations of evidence', 'Keterbatasan bukti yang dimasukkan', 'Limitations of the evidence included'],
    ['DISCUSSION', '23c', 'Diskusi: keterbatasan proses', 'Discussion: limitations of process', 'Keterbatasan proses review', 'Limitations of the review processes'],
    ['DISCUSSION', '23d', 'Diskusi: implikasi', 'Discussion: implications', 'Implikasi untuk praktik, kebijakan, dan penelitian', 'Implications for practice, policy and research'],
    ['OTHER', '24a', 'Registrasi', 'Registration', 'Nama dan nomor registrasi review, atau keterangan tidak diregistrasi', 'Registration name and number, or that it was not registered'],
    ['OTHER', '24b', 'Protokol', 'Protocol', 'Lokasi protokol, atau keterangan tidak ada protokol', 'Where the protocol can be accessed, or that none was prepared'],
    ['OTHER', '24c', 'Perubahan protokol', 'Protocol amendments', 'Perubahan terhadap registrasi atau protokol', 'Amendments to the registration or protocol'],
    ['OTHER', '25', 'Dukungan', 'Support', 'Sumber dukungan dan peran pemberi dana', 'Sources of support and role of funders'],
    ['OTHER', '26', 'Konflik kepentingan', 'Competing interests', 'Konflik kepentingan para penulis', 'Competing interests of the authors'],
    ['OTHER', '27', 'Ketersediaan data dan kode', 'Availability of data and code', 'Ketersediaan formulir, data ekstraksi, kode analisis, dan materi lain', 'Availability of forms, extracted data, analytic code and other materials']
  ];
  var PRISMA_SECTIONS = { TITLE: ['Judul', 'Title'], ABSTRACT: ['Abstrak', 'Abstract'], INTRODUCTION: ['Pendahuluan', 'Introduction'], METHODS: ['Metode', 'Methods'], RESULTS: ['Hasil', 'Results'], DISCUSSION: ['Diskusi', 'Discussion'], OTHER: ['Informasi lain', 'Other information'] };

  // GRADE (Guyatt GH, et al. J Clin Epidemiol 2011;64:383-94)
  var GRADE = {
    down: [['rob', 'Risiko bias', 'Risk of bias'], ['inconsistency', 'Inkonsistensi', 'Inconsistency'], ['indirectness', 'Ketidaklangsungan', 'Indirectness'], ['imprecision', 'Ketidaktepatan', 'Imprecision'], ['pubbias', 'Bias publikasi', 'Publication bias']],
    downLevels: [['0', 'Tidak serius', 'Not serious'], ['-1', 'Serius', 'Serious'], ['-2', 'Sangat serius', 'Very serious']],
    up: [['large', 'Efek besar', 'Large effect'], ['dose', 'Gradien dosis-respons', 'Dose-response gradient'], ['confounding', 'Perancu akan mengurangi efek', 'Plausible confounding would reduce the effect']],
    upLevels: [['0', 'Tidak', 'No'], ['1', '+1', '+1'], ['2', '+2', '+2']],
    certainty: [['high', 'Tinggi', 'High', '#2E9E5B'], ['moderate', 'Sedang', 'Moderate', '#7DB343'], ['low', 'Rendah', 'Low', '#E3B341'], ['verylow', 'Sangat rendah', 'Very low', '#C8413A']],
    score: function (g) {
      var start = g.design === 'obs' ? 2 : 4, s = start;
      GRADE.down.forEach(function (x) { s += Number(g[x[0]] || 0); }); GRADE.up.forEach(function (x) { s += Number(g[x[0]] || 0); });
      s = Math.max(1, Math.min(4, s));
      return ['verylow', 'low', 'moderate', 'high'][s - 1];
    }
  };

  var REASONS = [
    ['Populasi tidak sesuai', 'Wrong population'], ['Intervensi atau paparan tidak sesuai', 'Wrong intervention or exposure'], ['Pembanding tidak sesuai', 'Wrong comparator'],
    ['Hasil (outcome) tidak sesuai', 'Wrong outcomes'], ['Desain studi tidak sesuai', 'Wrong study design'], ['Setting tidak sesuai', 'Wrong setting'],
    ['Laporan ganda dari studi yang sama', 'Duplicate report of the same study'], ['Full-text tidak tersedia', 'Full text not available'], ['Hanya abstrak konferensi', 'Conference abstract only'], ['Bahasa', 'Language']
  ];

  // default extraction form: sections of fields { id, label, type: text|number|textarea|select, options }
  var FORM = [
    { id: 'study', label: ['Studi', 'Study'], fields: [
      { id: 'country', label: ['Negara', 'Country'], type: 'text' }, { id: 'setting', label: ['Setting', 'Setting'], type: 'text' },
      { id: 'design', label: ['Desain studi', 'Study design'], type: 'select', options: ['RCT', 'Cluster RCT', 'Quasi-experimental', 'Cohort', 'Case-control', 'Cross-sectional', 'Diagnostic accuracy', 'Other'] },
      { id: 'funding', label: ['Pendanaan', 'Funding'], type: 'text' }] },
    { id: 'participants', label: ['Peserta', 'Participants'], fields: [
      { id: 'n', label: ['Jumlah peserta', 'Number of participants'], type: 'number' }, { id: 'age', label: ['Umur (rerata atau median)', 'Age (mean or median)'], type: 'number' },
      { id: 'female', label: ['Perempuan (%)', 'Female (%)'], type: 'number' }, { id: 'criteria', label: ['Kriteria inklusi', 'Inclusion criteria'], type: 'textarea' }] },
    { id: 'interventions', label: ['Intervensi', 'Interventions'], fields: [
      { id: 'intervention', label: ['Intervensi', 'Intervention'], type: 'textarea' }, { id: 'comparator', label: ['Pembanding', 'Comparator'], type: 'textarea' },
      { id: 'duration', label: ['Lama intervensi (minggu)', 'Duration (weeks)'], type: 'number' }] },
    { id: 'notes', label: ['Catatan', 'Notes'], fields: [{ id: 'notes', label: ['Catatan ekstraksi', 'Extraction notes'], type: 'textarea' }] }
  ];
  // outcome kinds and the data fields entered for each study
  var OUTCOME_KINDS = {
    binary: { label: ['Dikotomus (kejadian/total)', 'Dichotomous (events/total)'], measures: ['RR', 'OR', 'RD', 'PETO'], fields: [['e1', 'Kejadian intervensi', 'Events, intervention'], ['n1', 'Total intervensi', 'Total, intervention'], ['e2', 'Kejadian kontrol', 'Events, control'], ['n2', 'Total kontrol', 'Total, control']] },
    continuous: { label: ['Kontinu (rerata, SD, n)', 'Continuous (mean, SD, n)'], measures: ['MD', 'SMD', 'ROM'], fields: [['m1', 'Rerata intervensi', 'Mean, intervention'], ['sd1', 'SD intervensi', 'SD, intervention'], ['n1', 'n intervensi', 'n, intervention'], ['m2', 'Rerata kontrol', 'Mean, control'], ['sd2', 'SD kontrol', 'SD, control'], ['n2', 'n kontrol', 'n, control']] },
    generic: { label: ['Estimasi efek (estimasi, IK atau SE)', 'Effect estimate (estimate, CI or SE)'], measures: ['GEN', 'GENR', 'HR'], fields: [['est', 'Estimasi', 'Estimate'], ['lo', 'Batas bawah IK', 'Lower CI'], ['hi', 'Batas atas IK', 'Upper CI'], ['se', 'SE (opsional)', 'SE (optional)']] },
    proportion: { label: ['Proporsi satu kelompok', 'Single proportion'], measures: ['PLO', 'PFT', 'PR'], fields: [['e', 'Kejadian', 'Events'], ['n', 'Total', 'Total']] },
    correlation: { label: ['Korelasi', 'Correlation'], measures: ['ZCOR'], fields: [['r', 'Koefisien r', 'Coefficient r'], ['n', 'n', 'n']] },
    mean: { label: ['Rerata satu kelompok', 'Single mean'], measures: ['MN'], fields: [['m', 'Rerata', 'Mean'], ['sd', 'SD', 'SD'], ['n', 'n', 'n']] },
    dta: { label: ['Akurasi diagnostik (TP, FP, FN, TN)', 'Diagnostic accuracy (TP, FP, FN, TN)'], measures: ['DTA'], fields: [['tp', 'TP', 'TP'], ['fp', 'FP', 'FP'], ['fn', 'FN', 'FN'], ['tn', 'TN', 'TN']] },
    nma_binary: { label: ['Jaringan, dikotomus per lengan', 'Network, dichotomous arms'], measures: ['OR', 'RR', 'RD'], arms: [['e', 'Kejadian', 'Events'], ['n', 'Total', 'Total']] },
    nma_continuous: { label: ['Jaringan, kontinu per lengan', 'Network, continuous arms'], measures: ['MD', 'SMD'], arms: [['m', 'Rerata', 'Mean'], ['sd', 'SD', 'SD'], ['n', 'n', 'n']] }
  };

  return { ROB: ROB, JUDGE: JUDGE, PRISMA: PRISMA, PRISMA_SECTIONS: PRISMA_SECTIONS, GRADE: GRADE, REASONS: REASONS, FORM: FORM, OUTCOME_KINDS: OUTCOME_KINDS };
});
