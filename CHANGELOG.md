# Catatan perubahan ARsitu

## 1.4.0 (Desember 2026) · Langganan Institusi

**Langganan Institusi/Lembaga** untuk kampus, fakultas, rumah sakit, dan lembaga riset, dengan cara kerja seperti langganan software tim:
- **Paket kursi All-in** 10, 30, 50, dan 100 akun untuk 6 atau 12 bulan, dengan diskon bertingkat 20%, 30%, 35%, dan 40% dari harga All-in per akun (8 baris paket baru, kolom baru `kuota_akun` di lembar **paket**). Untuk lebih dari 100 akun tersedia formulir **Minta penawaran**; admin membuat lembaganya secara manual.
- **Tiga cara membagi kursi:** daftar email oleh pengelola (tempel massal atau unggah CSV, email pemberitahuan opsional), **kode redeem** lembaga (`LBG-XXXXXX`, link `?gabung=`, dapat dimatikan atau diganti), dan **domain email** lembaga (otomatis saat masuk; harus domain milik pengelola, domain umum seperti gmail.com ditolak).
- **Dasbor pengelola** (Area Member > Lembaga): kursi terisi, status dan masa berlaku, daftar anggota dengan masuk terakhir dan aktivitas 30 hari per modul, unduh laporan CSV, beberapa pengelola, profil lembaga (NPWP, alamat), **perpanjang** (mulai setelah masa berjalan) atau **tambah kuota** (mulai hari ini) langsung ke Mayar, serta **kuitansi PDF** bernomor atas nama lembaga.
- **Anggota:** kartu keanggotaan, gabung dengan kode, dan keluar dari lembaga kapan saja. Langganan pribadi tidak diubah; akses memakai tanggal yang paling akhir.
- **Admin** (tab Admin): daftar lembaga, buat lembaga untuk penawaran khusus, tambah paket manual, nonaktifkan lembaga, kelola permintaan penawaran; admin dapat membuka dasbor setiap lembaga.
- Transaksi lembaga tidak dihitung dalam Ajak Teman.

**Server pusat 1.4.0 (`server/Kode.gs`):** lembar baru `lembaga`, `lembaga_paket`, `lembaga_anggota`, `penawaran`; kolom `kuota_akun` di **paket**; pengaturan `penjual_nama`, `penjual_alamat`, `penjual_npwp`, `penjual_kontak` (untuk kuitansi) dan `lembaga_maks_email_massal`. **Admin perlu menempel `Kode.gs` baru, menjalankan `setup()` sekali, lalu Kelola deployment > Versi baru** (URL tetap sama), dan membuat 8 produk Mayar lembaga.

**Lainnya:** bagian Langganan Institusi di Harga, FAQ, footer, syarat penggunaan, dan kebijakan privasi diperbarui. `config.js` tidak berubah.


## 1.3.0 (Desember 2026) · Video tutorial per modul dan Ajak Teman

**Video tutorial per modul.** Video lama diganti empat video baru: Collect (`KUmnmntO6Ec`), Stats (`JaLDVrdnCjU`), Q (`OGgHb2bAzHk`), dan Meta (`K21I-p-t-HI`).
- Beranda: bagian Video tutorial kini memakai tab Collect, Stats, Q, Meta di atas satu pemutar.
- Setiap modul: tombol **Tutorial** di menu atas (membuka jendela video kapan saja) dan kartu video di halaman awal yang dapat disembunyikan.
- YouTube (youtube-nocookie.com) baru dimuat setelah tombol putar ditekan. ID video diatur di `config.js` (kunci `tutorial` kini berisi `collect`, `stats`, `q`, `meta`, dan `en` untuk versi bahasa Inggris); hanya kunci ini yang berubah di `config.js`.

**Ajak Teman (afiliasi).**
- Setiap pengguna mendapat link ajakan (`https://arsitu.com/?ref=KODE`) di Area Member > Ajak Teman, dengan tombol salin, WhatsApp, Telegram, dan Bagikan. Link diingat browser selama 30 hari dan mengikat akun baru ke pengajak.
- Selama 12 bulan sejak teman mendaftar, setiap transaksi teman memberi pengajak bonus sesuai pilihannya: **bonus uang 5%** ke saldo, atau **tambahan masa aktif** 10% dari lama paket teman (minimal 3 hari) untuk modul yang sama, langsung tanpa produk Mayar baru.
- Saldo dapat ditarik mulai Rp100.000 ke rekening bank atau e-wallet. Admin menerima email, mentransfer manual, lalu menandai "Sudah ditransfer" atau "Tolak" (saldo kembali) di tab **Admin** Area Member; pengguna menerima email.
- Dasbor pengguna: teman terdaftar, transaksi teman, hari bonus, saldo, riwayat transaksi dan penarikan. Dasbor admin: penarikan menunggu, sudah ditransfer, bonus tercatat, pengajak teratas, transaksi lewat Ajak Teman, unduh CSV. Ringkasan juga di lembar **dasbor**.
- Mengajak diri sendiri dan akun yang sudah pernah masuk atau membayar tidak dihitung; webhook ganda tidak menggandakan bonus.
- Semua angka dapat diubah di lembar **pengaturan**: `ref_aktif`, `ref_persen`, `ref_min_tarik`, `ref_bulan`, `ref_hari_persen`, `ref_hari_min`.

**Server pusat 1.3.0 (`server/Kode.gs`):** lembar baru `referal` dan `penarikan`, kolom pengguna `kode_referal`, `diajak_oleh`, `diajak_tgl`, `hadiah_referal`. **Admin perlu menempel `Kode.gs` baru, menjalankan `setup()` sekali, lalu Kelola deployment > Versi baru** (URL tetap sama).

**Lainnya:** kebijakan privasi dan syarat penggunaan (bagian Ajak Teman) diperbarui; FAQ dan ajakan di bagian Harga; server pengembangan punya `/mock-pay` untuk mencoba pembayaran tiruan.


## 1.2.0 (Desember 2026) · ARsitu Meta 1.0.0 (modul keempat)

**ARsitu Meta: systematic review dan meta-analisis** di `/meta/`, satu akun dengan modul lain.

**Alur review (seperti Covidence):**
- Impor RIS, PubMed/MEDLINE, Web of Science, BibTeX, dan CSV (termasuk ekspor Scopus); pencarian PubMed dan Europe PMC langsung dari aplikasi.
- Deduplikasi otomatis (DOI, PMID, judul identik, dan judul mirip dalam tahun yang sama) dengan konfirmasi manual.
- Skrining judul/abstrak dan full-text dengan 1 atau 2 reviewer per referensi, blind, pintasan papan ketik (Y/M/N), sorotan kata kunci, alasan eksklusi wajib di full-text, serta resolusi konflik oleh reviewer utama.
- Unggah dan baca full-text (PDF) di Drive pemilik review.
- Formulir ekstraksi yang dapat dirancang, ekstraksi ganda dengan konsensus, hasil (outcome) biner, kontinu, generik, proporsi, korelasi, rerata, DTA, dan network.
- Risiko bias: RoB 2, ROBINS-I, QUADAS-2, Newcastle-Ottawa (kohort dan kasus-kontrol), JBI (potong lintang, prevalensi, kohort), plot traffic-light dan ringkasan.
- Urutan relevansi lokal (TF-IDF dan regresi logistik yang belajar dari keputusan, tanpa mengirim data) serta saran AI opsional dengan kunci API sendiri.
- Diagram PRISMA 2020 otomatis, tabel karakteristik studi, Summary of Findings GRADE, daftar periksa PRISMA 2020 (42 butir), laporan Word, dan skrip R (metafor, mada, netmeta).

**Meta-analisis:** OR, RR, RD, Peto OR, MD, SMD (Hedges g), ROM, HR/efek generik, proporsi (logit, Freeman-Tukey, mentah), korelasi (Fisher z), rerata; efek tetap (inverse variance, Mantel-Haenszel) dan efek acak (DL, REML, ML, PM, HE) dengan Hartung-Knapp; Q, I², H², τ² dengan IK Q-profile, interval prediksi; forest plot; subgrup; meta-regresi; funnel plot berkontur, uji Egger dan Begg, trim-and-fill, leave-one-out, kumulatif, plot Baujat; model bivariat DTA (REML) dengan SROC; network meta-analysis (teori graf, Rücker) dengan plot jaringan, tabel liga, P-score, dan uji inkonsistensi. Konverter median/IQR/rentang ke rerata/SD dan SE/IK ke efek.

**Validasi:** mesin dibandingkan dengan SciPy, statsmodels, PyMARE, dan kode NumPy independen (`meta/test/make_reference_meta.py`); data vaksin BCG cocok dengan keluaran metafor yang dipublikasikan (REML -0,7145; SE 0,1798; τ² 0,3132; I² 92,22%). Selisih relatif terbesar 1,75e-7.

**Kolaborasi:** review tim tersimpan di Google Spreadsheet dan folder Drive pemilik review melalui Konektor Data Meta (`server/KonektorMeta.gs`), dipasang otomatis seperti Konektor Collect. Peran: pemilik, reviewer utama, reviewer, pengamat. Review lokal di browser dapat dicadangkan dan dipulihkan. Tersedia contoh review untuk latihan.

**Paket:** ARsitu Meta dan Bundling Stats + Meta (8 paket baru, 36 paket total). All-in kini berisi empat modul; pemegang All-in yang dibeli sebelum Meta tersedia (termasuk pengguna kupon) otomatis mendapat Meta sampai masa All-in berakhir. Paket Gratis Meta: 1 review tim (300 referensi, 2 anggota) dan 1 review lokal; batas diatur di lembar **pengaturan**.

**Server pusat 1.2.0 (`server/Kode.gs`):** modul `meta`, peran `reviewer`, kolom `meta_sampai` dan `modul`, batas Meta, baris dasbor Meta. **Admin perlu menempel `Kode.gs` baru, menjalankan `setup()` sekali, lalu Kelola deployment > Versi baru** (URL tetap sama). Lihat PEDOMAN-SERVER.md bagian 1 dan 5A.

**Portal:** kartu ARsitu Meta, menu dan footer, harga dan paket gratis Meta, kebijakan privasi dan syarat penggunaan diperbarui.

Konfigurasi koneksi tidak berubah: `config.js`, `server/Konektor.gs`, `server/appsscript.json`, dan `CNAME` tidak disentuh.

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
