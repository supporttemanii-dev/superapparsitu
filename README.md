# ARsitu — aplikasi riset terpadu

**ARsitu** = *AR* (Anom Harjana & Rita Primayuni) + *in situ* (riset langsung di lapangan).
Satu aplikasi web, satu akun, tiga modul:

| Modul | Fungsi | Setara dengan |
|---|---|---|
| **ARsitu Collect** (`/collect/`) | Form builder (20+ jenis pertanyaan, skip logic, kolom hitung, validasi, GPS, foto, tanda tangan), pengisian offline (PWA), tautan & QR publik, dasbor interaktif, papan Kanban tugas, anggota & peran | KoBoToolbox, Clappia, Asana/Trello |
| **ARsitu Stats** (`/stats/`) | Analisis kuantitatif: deskriptif, uji beda, regresi, survival, diagnostik, epidemiologi, ekonomi kesehatan, peta; **SEM Builder visual** untuk CFA, CB-SEM, analisis jalur, dan PLS-SEM; uji lanjutan (SE robust/klaster, diagnostik regresi, model campuran, data panel, IV/2SLS, DiD, PSM/IPW, regresi kuantil, Tobit, probit, post-hoc, uji normalitas); laporan Word, skrip R | SPSS, STATA, AMOS, SmartPLS |
| **ARsitu Q** (`/q/`) | Analisis kualitatif: coding teks/audio/video, kueri, matriks, reliabilitas antar-coder, visualisasi interaktif (peta proyek, jaringan, peta konsep/pikiran dapat diatur dengan kursor; semua grafik dapat ditata ulang), COREQ, REFI-QDA | NVivo |

**Data penelitian tidak pernah dikirim ke server ARsitu.** Collect menyimpan formulir, jawaban, foto, dan tugas di
Google Spreadsheet & folder Drive milik pemilik proyek (lewat *Konektor Data* yang **dipasang otomatis** oleh aplikasi di Drive
pemilik: cukup tekan tombol dan izinkan akses Google); Stats & Q menyimpan di Google Drive pengguna atau di browser. Server ARsitu (Google Apps Script + Spreadsheet) hanya menyimpan akun, langganan, transaksi,
keanggotaan proyek, dan riwayat aktivitas.

## Arsitektur

```
Browser (GitHub Pages)                           Google Apps Script
┌──────────────────────────────┐   login, paket,   ┌─────────────────────────────┐
│ /  portal: beranda, harga,    │ ────────────────▶ │ Server pusat ARsitu         │◀── webhook Mayar.id
│    Area Member                │   proyek, anggota │ (Kode.gs + Spreadsheet)     │
│ /collect/  ARsitu Collect     │                   └──────────────┬──────────────┘
│ /stats/    ARsitu Stats       │                     "siapa & apa perannya?"
│ /q/        ARsitu Q           │   formulir, jawaban, tugas        │
│ assets/js/arsitu.js  (SSO)    │ ────────────────▶ ┌──────────────┴──────────────┐
└──────────────┬───────────────┘                   │ Konektor Data (Konektor.gs)  │
               │ Google Drive API (drive.file)     │ di Drive PEMILIK PROYEK      │
               ▼                                   └─────────────────────────────┘
      Drive pengguna (dataset Stats, proyek Q)
```

* **Login tunggal**: `assets/js/arsitu.js` menyimpan satu sesi bertanda tangan (`localStorage: arsitu.session`) untuk semua modul.
  Masuk dengan **Google** (disarankan; Stats/Q menyimpan ke Drive) atau **email + kata sandi** (dengan kode verifikasi email; cocok untuk enumerator).
* **Langganan per modul**: Collect, Stats, Q, bundling 2 modul, atau All-in. Harga dan tautan Mayar diatur di lembar `paket` spreadsheet server.

## Struktur repositori

```
index.html, assets/        Portal (beranda, harga, Area Member), logo, CSS & klien SSO
config.js                  SATU-SATUNYA berkas yang perlu diisi (Client ID Google, URL server, template konektor)
collect/                   ARsitu Collect (PWA: index.html, js/, css/, sw.js, manifest.json)
stats/, q/                 Hasil build ARsitu Stats & ARsitu Q (index.html satu berkas + contoh-data)
modules/stats, modules/q   Kode sumber Stats & Q (src/, web/build-web.js, test/)
modules/shared/diagram.js  Kanvas diagram interaktif bersama (SEM Builder, peta Q); disalin ke src/ kedua modul saat build
server/                    Kode.gs (server pusat) & Konektor.gs. Konektor.gs + appsscript.json DIBACA aplikasi untuk pemasangan otomatis — jangan dihapus
dev/                       Server pengembangan lokal (meniru Apps Script di Node) — tanpa akun Google
test/                      Uji server, konektor, dan mesin formulir Collect
privasi.html, syarat.html, LICENSE.txt, NOTICE.txt
```

## Memasang di GitHub Pages (ringkas)

1. Pasang server dan template konektor sesuai **PEDOMAN-SERVER.md** (paket `arsitu-server`).
2. Buat repositori **baru** (publik) di GitHub, lalu unggah seluruh isi folder ini:
   ```bash
   cd arsitu
   git init -b main
   git add .
   git commit -m "ARsitu 1.0.0"
   git remote add origin https://github.com/USERNAME/arsitu.git
   git push -u origin main
   ```
   (Tanpa Git: *Add file › Upload files*, seret semua isi folder, termasuk `.nojekyll`, `.gitignore`, `.github`.)
3. **Settings › Pages** › *Deploy from a branch* › `main` / `/ (root)` › Save. Situs aktif di `https://USERNAME.github.io/arsitu/`.
4. Edit `config.js` langsung di GitHub (ikon pensil): `googleClientId`, `serverUrl`, `collectTemplateUrl`, `publicUrl`. Commit.
5. Domain sendiri (nanti): Settings › Pages › Custom domain, lalu perbarui `publicUrl` di `config.js`, `APP_URL` di Kode.gs, dan
   *Authorized JavaScript origins* di Google Cloud.

## Mencoba di komputer sendiri (tanpa Google)

```bash
npm run dev          # http://localhost:8080 — server pusat & konektor tiruan berjalan di memori
```
Daftar dengan email apa saja; kode verifikasi tercetak di terminal. Langganan uji: buka
`http://localhost:8080/mock-grant?email=<email>&mod=all&months=1`. Saat menghubungkan proyek Collect, pakai URL
konektor `http://localhost:8080/mock/konektor/1`.

## Uji & build

```bash
npm test             # 104 uji: server pusat, konektor, mesin formulir, ARsitu Stats (validasi statistik, termasuk SEM & uji lanjutan), ARsitu Q
npm run build        # bangun ulang stats/index.html dan q/index.html setelah mengubah modules/*/src atau modules/shared
```
Uji berjalan otomatis di GitHub Actions (`.github/workflows/test.yml`).

## Mengubah tampilan & teks

* Warna & huruf mengikuti *Pedoman Identitas Logo ARsitu v1.0*: Teal Utama `#0E8C86`, Teal Dalam `#0B4F52`, Emas `#B8842F`,
  Tinta `#0B2A2C`; Sora (judul/logo) dan Inter (teks). Token ada di `assets/css/arsitu.css`.
* Logo master ada di `assets/img/` (utama, bertumpuk, lambang, wordmark, versi putih, ikon aplikasi, favicon).
* Teks portal: `index.html` (Bahasa Indonesia) dan kamus `EN` di `assets/js/portal.js`. Collect memakai `L('teks id', 'text en')`.

## Cara mengutip

Harjana, N. P. A., & Primayuni, N. L. P. R. (2026). *ARsitu: An integrated web platform for field data collection, quantitative statistics and qualitative analysis* (Version 1.1.0) [Computer software and documentation]. Zenodo. https://doi.org/10.5281/zenodo.24861373

## Lisensi

Hak cipta © 2026 Anom Harjana & Rita Primayuni. Perangkat lunak berpemilik — lihat `LICENSE.txt`.
Repositori publik hanya untuk hosting GitHub Pages dan tidak memberi hak sumber terbuka. Komponen pihak ketiga: `NOTICE.txt`.
