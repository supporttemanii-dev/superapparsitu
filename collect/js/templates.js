/* ARsitu Collect — starter templates for health & social research forms (bilingual). */
const Templates = (() => {
  const o = (arr) => arr.map((l, i) => ({ v: String(i + 1), l }));
  const T = () => {
    const en = ARSITU.lang() === 'en', t = (a, b) => (en ? b : a);
    return [
      { id: 'demografi', name: t('Data demografi responden', 'Respondent demographics'), desc: t('Umur, jenis kelamin, pendidikan, pekerjaan, status kawin', 'Age, sex, education, occupation, marital status'), judul: t('Data responden', 'Respondent data'),
        pertanyaan: [
          { id: 'h_demo', tipe: 'halaman', label: t('Data responden', 'Respondent data') },
          { id: 'nama', tipe: 'teks', label: t('Nama responden', 'Respondent name'), wajib: true, pii: true },
          { id: 'tgl_lahir', tipe: 'tanggal', label: t('Tanggal lahir', 'Date of birth'), wajib: true },
          { id: 'umur', tipe: 'hitung', label: t('Umur (tahun)', 'Age (years)'), rumus: 'tahun_antara(tgl_lahir, _tanggal)', desimal: 0, tampil_nilai: true, wajib: false },
          { id: 'jk', tipe: 'pilihan', label: t('Jenis kelamin', 'Sex'), wajib: true, opsi: o(t('Laki-laki|Perempuan', 'Male|Female').split('|')) },
          { id: 'pendidikan', tipe: 'dropdown', label: t('Pendidikan terakhir', 'Highest education'), wajib: true, opsi: o(t('Tidak sekolah|SD|SMP|SMA/SMK|Diploma|Sarjana|Pascasarjana', 'No schooling|Primary|Junior secondary|Senior secondary|Diploma|Bachelor|Postgraduate').split('|')) },
          { id: 'pekerjaan', tipe: 'pilihan', label: t('Pekerjaan utama', 'Main occupation'), wajib: true, lainnya: true, opsi: o(t('Tidak bekerja|Ibu rumah tangga|Petani/Nelayan|Buruh|Wiraswasta|Pegawai swasta|PNS/TNI/Polri|Pelajar/Mahasiswa', 'Not working|Homemaker|Farmer/Fisher|Labourer|Self-employed|Private employee|Civil servant/Military/Police|Student').split('|')) },
          { id: 'status_kawin', tipe: 'pilihan', label: t('Status perkawinan', 'Marital status'), opsi: o(t('Belum kawin|Kawin|Cerai hidup|Cerai mati', 'Single|Married|Divorced|Widowed').split('|')) },
          { id: 'telp', tipe: 'telepon', label: t('Nomor telepon', 'Phone number'), pii: true }
        ] },
      { id: 'rumahtangga', name: t('Kunjungan rumah tangga', 'Household visit'), desc: t('Identitas wilayah, GPS, foto rumah, anggota rumah tangga, persetujuan', 'Area, GPS, house photo, household members, consent'), judul: t('Survei rumah tangga', 'Household survey'),
        persetujuan: t('Saya telah mendapat penjelasan tentang penelitian ini dan bersedia berpartisipasi secara sukarela.', 'I have been told about this study and agree to take part voluntarily.'),
        pertanyaan: [
          { id: 'h_wil', tipe: 'halaman', label: t('Identitas wilayah', 'Area') },
          { id: 'desa', tipe: 'teks', label: t('Desa/Kelurahan', 'Village'), wajib: true },
          { id: 'rt_rw', tipe: 'teks', label: 'RT/RW' },
          { id: 'lokasi', tipe: 'lokasi', label: t('Lokasi rumah (GPS)', 'House location (GPS)'), wajib: true },
          { id: 'foto_rumah', tipe: 'foto', label: t('Foto rumah', 'Photo of the house') },
          { id: 'h_art', tipe: 'halaman', label: t('Anggota rumah tangga', 'Household members') },
          { id: 'jml_art', tipe: 'angka', label: t('Jumlah anggota rumah tangga', 'Number of household members'), wajib: true, min: 1, max: 30 },
          { id: 'ada_balita', tipe: 'ya_tidak', label: t('Apakah ada balita di rumah ini?', 'Is there a child under five in this household?'), wajib: true },
          { id: 'jml_balita', tipe: 'angka', label: t('Jumlah balita', 'Number of children under five'), wajib: true, min: 1, max: 10, logika: { gabung: 'dan', syarat: [{ q: 'ada_balita', op: '=', v: '1' }] } },
          { id: 'sumber_air', tipe: 'pilihan', label: t('Sumber air minum utama', 'Main drinking water source'), lainnya: true, opsi: o(t('Air kemasan/isi ulang|Ledeng|Sumur bor|Sumur gali terlindung|Mata air|Air hujan', 'Bottled/refill|Piped|Borehole|Protected well|Spring|Rainwater').split('|')) },
          { id: 'catatan_enum', tipe: 'paragraf', label: t('Catatan enumerator', 'Enumerator notes') }
        ] },
      { id: 'gizi', name: t('Status gizi balita', 'Child nutrition status'), desc: t('Berat & tinggi badan, IMT otomatis, imunisasi, ASI', 'Weight & height, automatic BMI, immunisation, breastfeeding'), judul: t('Pengukuran gizi balita', 'Child nutrition measurement'),
        pertanyaan: [
          { id: 'h_anak', tipe: 'halaman', label: t('Identitas anak', 'Child') },
          { id: 'nama_anak', tipe: 'teks', label: t('Nama anak', "Child's name"), wajib: true, pii: true },
          { id: 'tgl_lahir_anak', tipe: 'tanggal', label: t('Tanggal lahir anak', "Child's date of birth"), wajib: true },
          { id: 'umur_bulan', tipe: 'hitung', label: t('Umur (bulan)', 'Age (months)'), rumus: 'bulat(hari_antara(tgl_lahir_anak, _tanggal) / 30.4375, 0)', desimal: 0 },
          { id: 'jk_anak', tipe: 'pilihan', label: t('Jenis kelamin anak', "Child's sex"), wajib: true, opsi: o(t('Laki-laki|Perempuan', 'Male|Female').split('|')) },
          { id: 'h_ukur', tipe: 'halaman', label: t('Pengukuran', 'Measurements') },
          { id: 'bb', tipe: 'desimal', label: t('Berat badan (kg)', 'Weight (kg)'), wajib: true, min: 1, max: 40 },
          { id: 'tb', tipe: 'desimal', label: t('Panjang/tinggi badan (cm)', 'Length/height (cm)'), wajib: true, min: 40, max: 130 },
          { id: 'imt', tipe: 'hitung', label: t('IMT (kg/m²)', 'BMI (kg/m²)'), rumus: 'bulat(bb / ((tb/100)*(tb/100)), 1)', desimal: 1 },
          { id: 'imunisasi', tipe: 'kotakcentang', label: t('Imunisasi yang sudah diterima', 'Immunisations received'), opsi: o(['HB-0', 'BCG', 'Polio', 'DPT-HB-Hib', t('Campak/MR', 'Measles/MR'), 'PCV']) },
          { id: 'asi_eksklusif', tipe: 'ya_tidak', label: t('Mendapat ASI eksklusif 6 bulan?', 'Exclusively breastfed for 6 months?'), logika: { gabung: 'dan', syarat: [{ q: 'umur_bulan', op: '>=', v: 6 }] } }
        ] },
      { id: 'ptm', name: t('Skrining penyakit tidak menular', 'NCD screening'), desc: t('Tekanan darah, gula darah, merokok, aktivitas fisik', 'Blood pressure, blood glucose, smoking, physical activity'), judul: t('Skrining PTM', 'NCD screening'),
        pertanyaan: [
          { id: 'h_ukur', tipe: 'halaman', label: t('Pengukuran', 'Measurements') },
          { id: 'sistolik', tipe: 'angka', label: t('Tekanan darah sistolik (mmHg)', 'Systolic blood pressure (mmHg)'), wajib: true, min: 60, max: 260 },
          { id: 'diastolik', tipe: 'angka', label: t('Tekanan darah diastolik (mmHg)', 'Diastolic blood pressure (mmHg)'), wajib: true, min: 30, max: 160 },
          { id: 'hipertensi', tipe: 'hitung', label: t('Hipertensi (≥140/90)', 'Hypertension (≥140/90)'), rumus: 'jika(sistolik >= 140 || diastolik >= 90, 1, 0)', desimal: 0 },
          { id: 'gds', tipe: 'angka', label: t('Gula darah sewaktu (mg/dL)', 'Random blood glucose (mg/dL)'), min: 30, max: 600 },
          { id: 'h_perilaku', tipe: 'halaman', label: t('Perilaku', 'Behaviour') },
          { id: 'merokok', tipe: 'pilihan', label: t('Status merokok', 'Smoking status'), wajib: true, opsi: o(t('Tidak pernah|Mantan perokok|Perokok saat ini', 'Never|Former smoker|Current smoker').split('|')) },
          { id: 'batang', tipe: 'angka', label: t('Rata-rata batang rokok per hari', 'Average cigarettes per day'), min: 1, max: 100, logika: { gabung: 'dan', syarat: [{ q: 'merokok', op: '=', v: '3' }] } },
          { id: 'aktivitas', tipe: 'skala_linear', label: t('Seberapa sering Anda berolahraga dalam seminggu? (hari)', 'How many days a week do you exercise?'), min: 0, max: 7 }
        ] },
      { id: 'kepuasan', name: t('Kepuasan layanan (umum)', 'Service satisfaction (general)'), desc: t('Rating, skala matriks, NPS, saran', 'Ratings, matrix scale, NPS, suggestions'), judul: t('Survei kepuasan', 'Satisfaction survey'),
        pertanyaan: [
          { id: 'kepuasan_umum', tipe: 'rating', label: t('Secara umum, seberapa puas Anda?', 'Overall, how satisfied are you?'), wajib: true, max: 5 },
          { id: 'aspek', tipe: 'matriks', label: t('Nilai aspek layanan berikut', 'Rate these aspects of the service'), baris: o(t('Kemudahan prosedur|Kecepatan|Keramahan petugas|Kebersihan', 'Ease of procedure|Speed|Staff friendliness|Cleanliness').split('|')), opsi: o(t('Buruk|Cukup|Baik|Sangat baik', 'Poor|Fair|Good|Very good').split('|')) },
          { id: 'nps', tipe: 'skala_linear', label: t('Seberapa mungkin Anda merekomendasikan layanan ini?', 'How likely are you to recommend this service?'), min: 0, max: 10, lbl_min: t('Tidak mungkin', 'Not likely'), lbl_max: t('Sangat mungkin', 'Very likely') },
          { id: 'saran', tipe: 'paragraf', label: t('Saran perbaikan', 'Suggestions for improvement') }
        ] }
    ];
  };
  return { list: () => T(), get: (id) => JSON.parse(JSON.stringify(T().find(x => x.id === id))) };
})();
