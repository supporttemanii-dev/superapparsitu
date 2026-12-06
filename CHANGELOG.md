# Catatan perubahan ARsitu

## 1.1.0 (Desember 2026) · ARsitu Stats 4.4.0 · ARsitu Q 1.1.0

**DOI Zenodo:** [10.5281/zenodo.24861373](https://doi.org/10.5281/zenodo.24861373). DOI dan tautan Zenodo diisi di `config.js` (kunci baru `doi` dan `zenodoUrl`; kunci lain tidak diubah) lalu tampil di dialog Kutip dan Tentang ARsitu Stats dan ARsitu Q (APA, Vancouver, Harvard, IEEE, BibTeX, RIS memakai DOI dan penerbit Zenodo) serta di kaki portal.

**Video tutorial:** bagian "Video tutorial" di halaman utama (di bawah Cara kerja), tautan "Tutorial" di menu atas dan "Video tutorial" di footer. Video tampil sebagai sampul dengan tombol putar; pemutar YouTube (youtube-nocookie.com) baru dimuat setelah tombol putar ditekan. ID video diatur di `config.js` lewat kunci baru `tutorial: { id, en }`. Bila `en` kosong, tampilan English memakai video bahasa Indonesia dengan catatan cara menyalakan terjemahan otomatis. Kebijakan privasi diperbarui untuk menyebut YouTube.

Konfigurasi koneksi tidak berubah: `config.js` (Client ID Google, URL server, API key, template konektor, `publicUrl`) dan `server/*.gs` tidak disentuh.

### ARsitu Stats 4.4.0
**SEM Builder visual (seperti SEM Builder di Stata).** Konstruk laten (oval) dan variabel teramati (kotak) digambar di kanvas. Panah ditarik dengan kursor atau jari: laten ke teramati menjadi muatan, ke laten atau antarvariabel teramati menjadi jalur. Tersedia juga mode kovarians. Setiap elemen dapat digeser bebas, dengan zoom/geser/cubit, pilih banyak, ratakan dan sebar, tempel ke grid, tata letak otomatis, urungkan/ulangi, layar penuh, serta unduh PNG/SVG. Gambar dan sintaks (gaya lavaan: `=~`, `<~`, `~`, `~~`, label `a*X`, `:=`) selalu sinkron. Tata letak tersimpan bersama analisis dan dipakai lagi untuk diagram di hasil, Word, dan PDF.

**Analisis baru, kategori "SEM & analisis jalur":**
- Analisis faktor konfirmatori (CFA)
- Model persamaan struktural CB-SEM. Estimasinya ML dengan SE informasi ekspektasi, solusi terstandar, R², efek langsung/tidak langsung/total (metode delta dan bootstrap), serta parameter turunan. Indeks kecocokannya χ², CFI, TLI, RMSEA dengan IK 90% dan PCLOSE, SRMR, GFI/AGFI, AIC/BIC. Juga tersedia indeks modifikasi, CR, AVE, α, ω, Fornell-Larcker, dan HTMT.
- Analisis jalur dengan variabel teramati
- PLS-SEM gaya SmartPLS: reflektif/formatif, path weighting, bootstrapping (t, p, IK persentil), R² dan R² terkoreksi, f², VIF dalam/luar, rho_A, CR, AVE, HTMT, Fornell-Larcker, muatan silang, efek total/tidak langsung, SRMR, dan Q²predict.
- Reliabilitas skala: Cronbach α, alpha terstandar, omega McDonald, statistik butir, dan alpha bila butir dihapus.

**Analisis baru, kategori "Ekonometrika & regresi lanjutan" (setara Stata):**
- Regresi dengan SE robust (HC0 sampai HC3; HC1 = `vce(robust)`) dan SE klaster (`vce(cluster)`).
- Diagnostik regresi: VIF, Breusch-Pagan/Cook-Weisberg (`hettest`), Koenker, White (`imtest`), Ramsey RESET (`ovtest`), Shapiro-Wilk residual, Durbin-Watson, Cook's D, leverage, dan angka kondisi.
- Model linear campuran (`mixed`): intersep dan kemiringan acak, REML/ML, ICC, dan uji LR.
- Data panel (`xtreg`): FE, RE Swamy-Arora, uji F u_i, Hausman, LM Breusch-Pagan, efek waktu two-way, dan SE klaster.
- Variabel instrumen 2SLS (`ivregress`): F tahap pertama, R² parsial, Wu-Hausman, Sargan, dan pembanding OLS.
- Difference-in-differences dengan grafik tren.
- Skor kecenderungan (`teffects`): pencocokan tetangga terdekat (SE Abadie-Imbens), IPW ATE/ATT, dan tabel keseimbangan.
- Regresi kuantil (`qreg`), Tobit, serta probit dengan efek marginal rata-rata (`margins, dydx(*)`).

**Juga baru:** uji post-hoc (Tukey HSD, Games-Howell, Dunn) dan uji normalitas lengkap (Shapiro-Wilk, Shapiro-Francia, D'Agostino, Anscombe-Glynn, K², Jarque-Bera, Anderson-Darling, Lilliefors).

**Kelengkapan setiap analisis baru:**
- Panduan lengkap di Pustaka uji, tooltip untuk setiap isian, jalur Navigator, dan contoh.
- Interpretasi otomatis dan baris APA dalam bahasa Indonesia dan Inggris.
- Skrip "Migrasi ke RStudio" dengan pemeriksaan otomatis (lavaan, seminr, psych, sandwich, lmtest, car, lme4, plm, AER, quantreg, nortest, moments, rstatix).

**Data contoh baru:** `contoh_sem.csv` dan `contoh_panel.csv`.

**Validasi:** `test/make_reference_sem.py` dan `test/stats-sem.test.js` membandingkan hasil dengan semopy, statsmodels, linearmodels, pingouin, scikit-posthocs, dan SciPy. Rinciannya ada di `docs/VALIDASI.md`.

### ARsitu Q 1.1.0
- Peta proyek dan jaringan ko-okurensi kini tampil sebagai kanvas interaktif. Simpul dapat digeser dengan kursor atau jari, tersedia zoom/geser/cubit, pilih banyak, ratakan, tata letak otomatis (bertingkat, gaya, lingkaran, radial, grid), ukuran teks, layar penuh, dan PNG/SVG. Tata letaknya tersimpan di proyek dan dipakai di laporan Word/PDF.
- Peta konsep dan peta pikiran memakai kanvas baru yang sama. Kanvasnya tidak terbatas, simpul tidak terpotong, ada mode hubungkan, label hubungan, tambah simpul dari kode/kasus, serta urungkan/ulangi.
- Semua grafik lain (awan kata, tree map, sunburst, dendrogram, heat map, pohon kata, diagram perbandingan, batang) memiliki tombol "Atur tata letak". Setiap teks atau bentuk dapat digeser, diubah teksnya, atau disembunyikan. Kanvas dapat diperbesar agar tidak ada yang terpotong, dan ukuran teks dapat diskalakan.

### Responsif di semua perangkat
- Menu modul (ikon kotak-kotak) di Stats, Q, Collect, dan portal tidak lagi terpotong atau tertutup panel. Di desktop menu ini berupa dropdown yang selalu berada di dalam layar; di ponsel berupa lembar bawah.
- ARsitu Q di ponsel: lima tab utama (Beranda, Proyek, Coding, Analisis, Laporan) pindah ke bilah bawah yang selalu terlihat. Petunjuk "geser untuk melihat lainnya" tidak lagi menutupi label tombol, dan kolom pilihan di tampilan sumber tidak melebar keluar layar.
- ARsitu Collect di ponsel: enam tab proyek selalu tampil penuh (ikon dan label). Tab aktif selalu terlihat. Cache aplikasi offline diperbarui (`arsitu-collect-v1.1.1`).
- Portal: kepala halaman muat di layar 360 px.
- SEM Builder dan semua kanvas baru mendukung sentuhan (geser, cubit untuk zoom), toolbar yang dapat digulir di ponsel, dan panel variabel berbentuk laci.

### Pengembang
- Kanvas diagram bersama ada di `modules/shared/diagram.js` dan disalin otomatis ke `modules/stats/src/Diagram.html` dan `modules/q/src/Diagram.js` oleh `npm run build`.
- `npm test`: 104 uji (sebelumnya 94).
