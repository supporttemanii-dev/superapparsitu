# Pedoman Setting Server ARsitu

Versi 1.0.0 · Desember 2026 · ARsitu (Anom Harjana & Rita Primayuni)

Dokumen ini memandu pemasangan seluruh bagian server ARsitu, dari nol sampai siap menerima pembayaran.
Perkiraan waktu: 60–90 menit untuk pemasangan pertama.

## Isi paket

| Berkas | Fungsi |
|---|---|
| `server/Kode.gs`, `server/appsscript.json` | **Server pusat ARsitu**: login tunggal (Google + email/kata sandi), langganan per modul, webhook Mayar, daftar proyek Collect & anggota |
| `konektor/Konektor.gs`, `konektor/appsscript.json` | **Konektor Data ARsitu Collect**: skrip kecil yang berjalan di Drive pemilik proyek. **Dipasang otomatis oleh aplikasi** (salinan berkas yang sama ada di repo `server/` dan dibaca aplikasi). Berkas di paket ini dipakai untuk template cara manual (cadangan) |
| `server/KonektorMeta.gs` | **Konektor Data ARsitu Meta**: sama seperti Konektor Collect, tetapi untuk review sistematis (referensi, suara skrining, full-text, ekstraksi, risiko bias). Dipasang otomatis oleh aplikasi Meta |
| `daftar-produk-mayar.csv` | Daftar 28 produk yang dibuat di Mayar (nama harus sama persis) |
| `PEDOMAN-SERVER.md` | Dokumen ini |

## 0. Gambaran sistem

```
Pengguna (browser) ──► website GitHub Pages (index.html, collect/, stats/, q/, meta/, config.js)
     │
     ├─► Server pusat ARsitu  (Apps Script + Spreadsheet "ARsitu Server", milik admin)
     │      lembar: pengguna, aktivitas, pembayaran, paket, proyek, anggota, pengaturan, dasbor
     │      ◄── webhook Mayar.id (pembayaran ke modul aktif otomatis)
     │
     ├─► Konektor Data proyek Collect (Apps Script di Drive PEMILIK PROYEK, satu per proyek)
     │      formulir, jawaban (lembar data_<id>), foto (folder Drive), tugas, log
     │      └─ hanya bertanya ke server pusat: "sesi ini milik siapa & apa perannya?"
     │
     ├─► Konektor Data review Meta (KonektorMeta.gs di Drive PEMILIK REVIEW, satu per review)
     │      referensi, suara skrining, full-text (folder Drive), ekstraksi, risiko bias, log
     │      └─ sama: hanya bertanya peran (pemilik, reviewer utama, reviewer, pengamat)
     │
     └─► Google Drive pengguna (dataset ARsitu Stats, proyek ARsitu Q; izin drive.file)
```

Prinsip yang perlu dijaga: **server pusat tidak pernah menerima data penelitian.** Jangan menambahkan kode yang
meneruskan jawaban formulir atau dataset ke server pusat.

Yang Anda perlukan:
* Satu akun Google **khusus admin ARsitu** (disarankan email baru, mis. `admin.arsitu@gmail.com`), dipakai untuk server pusat, template konektor, dan Google Cloud.
* Akun GitHub (untuk website) dan akun Mayar.id (untuk pembayaran).

---

## 1. Memasang server pusat

1. Masuk ke Google dengan akun admin. Buat Google Spreadsheet baru, beri nama **ARsitu Server**.
2. Menu **Ekstensi > Apps Script**. Proyek skrip yang terbuka terikat ke spreadsheet ini.
3. Ganti isi `Kode.gs` (berkas bawaan bernama `Code.gs`, boleh diganti nama) dengan isi `server/Kode.gs`.
4. **Setelan project** (ikon roda gigi) > centang **Tampilkan file manifes "appsscript.json" di editor**. Buka `appsscript.json`, ganti isinya dengan `server/appsscript.json`.
5. Di bagian atas `Kode.gs`, isi:
   ```js
   var CLIENT_ID = '';            // isi setelah langkah 3 (boleh kosong dulu)
   var ADMIN_EMAILS = 'anom@gmail.com,rita@gmail.com';
   var APP_URL = 'https://USERNAME.github.io/arsitu/';   // alamat website, diakhiri garis miring
   ```
6. Simpan (Ctrl+S). Pilih fungsi **setup** di daftar fungsi > **Jalankan** > izinkan akses (Tinjau izin > pilih akun admin > Lanjutan > Buka ... > Izinkan).
   `setup()` membuat lembar `pengguna, aktivitas, pembayaran, paket (36 paket bawaan), proyek, anggota, pengaturan, events, totals, visitors, dasbor`,
   serta kunci rahasia sesi, *pepper* kata sandi, dan kunci webhook. Buka **Log eksekusi** dan catat **URL webhook Mayar**.
7. **Terapkan > Deployment baru** > jenis **Aplikasi web** (ikon roda gigi):
   * Deskripsi: `ARsitu 1.0.0`
   * Jalankan sebagai: **Saya (akun admin)**
   * Yang memiliki akses: **Siapa saja**
8. Klik **Terapkan**, salin **URL aplikasi web** (berakhiran `/exec`). Ini nilai `serverUrl` di `config.js`.
9. Uji: buka URL `/exec` itu di browser. Harus tampil `{"ok":true,"app":"ARsitu server","version":"1.0.0"}`.

> **Memperbarui kode server nanti:** tempel kode baru, simpan, lalu **Terapkan > Kelola deployment > ✏️ Edit > Versi: Versi baru > Terapkan**.
> URL `/exec` tetap sama. Jangan membuat "Deployment baru" lagi karena URL akan berubah.

> **Pembaruan ke 1.4.0 (Langganan Institusi):** tempel `Kode.gs` baru (salin kembali `CLIENT_ID`, `ADMIN_EMAILS`, `APP_URL`), jalankan
> **setup()**, lalu **Kelola deployment > Edit > Versi baru**. `setup()` menambah lembar `lembaga`, `lembaga_paket`, `lembaga_anggota`, `penawaran`,
> kolom `kuota_akun` dan 8 paket lembaga di lembar **paket**, serta pengaturan `penjual_...`. Isi `penjual_nama`, `penjual_alamat`, `penjual_npwp`,
> dan `penjual_kontak` agar kuitansi lembaga lengkap. Buat 8 produk Mayar dengan nama persis: `ARsitu Lembaga 10 akun 6 bulan`, `ARsitu Lembaga 10 akun 12 bulan`,
> `ARsitu Lembaga 30 akun 6 bulan`, `ARsitu Lembaga 30 akun 12 bulan`, `ARsitu Lembaga 50 akun 6 bulan`, `ARsitu Lembaga 50 akun 12 bulan`,
> `ARsitu Lembaga 100 akun 6 bulan`, `ARsitu Lembaga 100 akun 12 bulan`, lalu tempel tautannya di kolom `tautan_mayar`.

> **Pembaruan ke 1.3.0 (Ajak Teman):** sama seperti di bawah: tempel `Kode.gs` baru (salin kembali `CLIENT_ID`, `ADMIN_EMAILS`, `APP_URL`),
> jalankan **setup()**, lalu **Kelola deployment > Edit > Versi baru**. `setup()` menambah lembar `referal` dan `penarikan`, empat kolom
> pengguna, dan enam kunci `ref_...` di lembar **pengaturan**. `"version"` di URL `/exec` menjadi `1.3.0`.

> **Pembaruan ke 1.2.0 (ARsitu Meta), sekali saja untuk server yang sudah berjalan:**
> 1. Ganti seluruh isi `Kode.gs` dengan `server/Kode.gs` versi 1.2.0. Isian di bagian atas (`CLIENT_ID`, `ADMIN_EMAILS`, `APP_URL`) salin kembali dari kode lama.
> 2. Simpan, pilih fungsi **setup** > **Jalankan**. Fungsi ini aman dijalankan ulang: menambah kolom `meta_sampai` di lembar **pengguna**,
>    kolom `modul` di lembar **proyek**, 8 paket baru (Meta dan Bundling Stats + Meta) di lembar **paket**, serta kunci batas Meta di
>    lembar **pengaturan**. Data, harga, dan tautan Mayar yang sudah ada tidak diubah.
> 3. **Terapkan > Kelola deployment > Edit > Versi baru > Terapkan**. Buka URL `/exec`: harus tampil `"version":"1.2.0"`.
>
> `serverUrl`, Client ID, dan `config.js` tidak perlu diubah. Pemegang All-in (termasuk pengguna kupon) otomatis mendapat Meta sampai
> tanggal berakhir All-in mereka.

> **Jangan** menghapus atau mengganti nama lembar, dan jangan mengubah urutan kolom. Kolom `hash_sandi` dan `garam` sengaja disembunyikan.
> Jangan membagikan spreadsheet ini kepada siapa pun selain admin.

### Kuota yang perlu diketahui (akun Google gratis)
| Kuota | Batas harian | Dipakai untuk |
|---|---|---|
| Email (MailApp) | 100 penerima/hari (Google Workspace: 1.500) | kode verifikasi pendaftaran, lupa kata sandi, undangan anggota |
| UrlFetch | 20.000 panggilan/hari | verifikasi login Google, verifikasi transaksi Mayar |
| Waktu eksekusi | 6 menit per panggilan, 90 menit/hari untuk pemicu | tidak ada pemicu terjadwal di ARsitu |

Bila pendaftaran harian melebihi kuota email, ubah `wajib_verifikasi_email` menjadi `tidak` di lembar **pengaturan** (sementara), atau pakai akun Google Workspace.

---

## 2. Script properties (opsional tetapi disarankan)

Editor Apps Script > **Setelan project > Properti skrip > Tambahkan properti**:

| Properti | Nilai | Fungsi |
|---|---|---|
| `MAYAR_API_KEY` | API key dari Mayar (Integrasi > API Key) | Setiap pembayaran dicek ulang ke API Mayar sebelum modul diaktifkan (mencegah webhook palsu) |
| `WEB_APP_URL` | URL `/exec` server | Dipakai fungsi `cekWebhook()` |
| `MAYAR_API_BASE` | biarkan kosong | Hanya bila Mayar mengubah alamat API (bawaan `https://api.mayar.id/hl/v2`) |

`SESSION_SECRET`, `PASSWORD_PEPPER`, dan `WEBHOOK_KEY` dibuat otomatis oleh `setup()`. **Jangan diubah**: mengganti `SESSION_SECRET`
mengeluarkan semua pengguna; mengganti `PASSWORD_PEPPER` membuat semua kata sandi tidak berlaku.

---

## 3. Google Cloud: OAuth Client ID ("Lanjutkan dengan Google")

1. Buka <https://console.cloud.google.com/> dengan akun admin > buat project baru **ARsitu**.
2. **APIs & Services > Library** > aktifkan **Google Drive API** dan **Apps Script API** (untuk pemasangan otomatis konektor).
   Opsional untuk tombol "pilih folder lain": aktifkan juga **Google Picker API**.
3. **APIs & Services > OAuth consent screen** (Google Auth Platform):
   * User type: **External**. App name: **ARsitu**. User support email & developer contact: email admin.
   * App logo: `assets/img/icon-512.png` dari repo (opsional; logo memerlukan verifikasi merek).
   * App domain: homepage `https://USERNAME.github.io/arsitu/`, privacy policy `.../privasi.html`, terms `.../syarat.html`.
   * Authorized domains: `github.io` (atau domain Anda sendiri nanti).
   * Scopes:
     * `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`, `.../auth/drive.file`, login, Stats, Q (*non-sensitive*).
     * `.../auth/script.projects` dan `.../auth/script.deployments`, **pemasangan otomatis Konektor Data Collect**. Keduanya *sensitive*:
       hanya diminta saat pemilik proyek menekan "Pasang konektor otomatis".
   * Publishing status: klik **Publish app** (In production). Selama masih *Testing*, hanya akun yang didaftarkan sebagai *test user* yang bisa masuk.
   * **Verifikasi aplikasi** (wajib untuk scope sensitive bila pengguna > 100): ajukan dari halaman *Verification Center*. Siapkan halaman
     beranda, kebijakan privasi (`privasi.html`), domain terverifikasi (Search Console), dan video singkat yang memperlihatkan alur
     "Pasang konektor otomatis". Selama belum terverifikasi, pengguna melihat layar "Google belum memverifikasi aplikasi ini"
     (bisa dilanjutkan lewat *Lanjutan*) dan jumlah pengguna scope sensitive dibatasi 100. Tidak perlu audit keamanan pihak ketiga
     (itu hanya untuk scope *restricted*, yang tidak dipakai ARsitu).
4. **APIs & Services > Credentials > Create credentials > OAuth client ID**:
   * Application type: **Web application**, nama: `ARsitu web`.
   * **Authorized JavaScript origins**: `https://USERNAME.github.io` (tanpa garis miring, tanpa `/arsitu`). Tambahkan juga domain sendiri nanti, mis. `https://arsitu.id`.
   * Authorized redirect URIs: **kosongkan**.
5. Salin **Client ID** (`...apps.googleusercontent.com`):
   * tempel ke `CLIENT_ID` di `Kode.gs` (lalu Terapkan > Kelola deployment > Versi baru), dan
   * tempel ke `googleClientId` di `config.js` website.

Tanpa Client ID, ARsitu tetap berjalan dengan **email + kata sandi** saja; Stats dan Q lalu menyimpan data di browser pengguna,
dan Konektor Data Collect hanya bisa dipasang dengan cara manual.

6. *(Opsional)* **Pilih folder lain** saat memasang konektor (Google Picker): **Credentials > Create credentials > API key**, batasi ke
   *Google Picker API* dan *Website restrictions* alamat situs Anda. Isi `googleApiKey` di `config.js`, dan `googleAppId` dengan
   **Project number** (IAM & Admin > Settings). Tanpa ini, data proyek otomatis dibuat di folder `ARsitu Collect / <nama proyek>`.

---

## 4. Website (GitHub Pages)

Ikuti `README.md` di paket repo. Setelah situs aktif, isi `config.js`:

```js
window.ARSITU_CONFIG = {
  googleClientId: '1234567890-xxxx.apps.googleusercontent.com',
  serverUrl: 'https://script.google.com/macros/s/AKfy.../exec',
  collectTemplateUrl: '',   // hanya untuk cara manual (bagian 5.2); boleh kosong
  googleApiKey: '', googleAppId: '',   // opsional: tombol "pilih folder lain" (bagian 3, langkah 6)
  publicUrl: 'https://USERNAME.github.io/arsitu/',
  free: { stats: { rows: 30 }, q: { projects: 1, sources: 3, words: 10000, mediaMinutes: 10 }, collect: { projects: 1, forms: 1, members: 50 } },
  contact: { whatsapp: '', email: '' }
};
```

Batas gratis **Collect** yang benar-benar berlaku diatur di lembar **pengaturan** server (nilai di `config.js` hanya untuk tampilan).
Batas Stats dan Q diatur di `config.js`.

---

## 5. Konektor Data ARsitu Collect

Setiap proyek Collect menyimpan formulir, jawaban, foto, dan tugas di Google Drive **pemilik proyek**. Enumerator (yang bisa saja tidak
punya akun Google) dan responden publik juga harus bisa mengirim jawaban ke Drive itu. Karena itu dipasang sebuah skrip kecil milik
pemilik proyek, yaitu **Konektor Data**. Stats dan Q tidak memerlukannya karena di sana hanya pemilik akun yang menulis ke Drive-nya
sendiri, langsung dari browser.

### 5.1 Pemasangan otomatis (cara utama, tanpa salin/tempel)

Tidak ada yang perlu disiapkan admin selain Client ID (bagian 3) dan `serverUrl`. Aplikasi membaca kode konektor dari
`server/Konektor.gs` di website, menyisipkan URL server pusat, lalu memasangnya di Drive pemilik proyek.

Yang dilakukan **pemilik proyek** (semuanya dipandu di aplikasi: Collect > proyek > **Pengaturan**, plus tombol
**Panduan lengkap & pemecahan masalah**):

| Langkah | Pengguna | Yang terjadi otomatis |
|---|---|---|
| 1 | Klik **Buka pengaturan Apps Script** > geser **Google Apps Script API** ke *Aktif* (sekali per akun Google) | - |
| 2 | Klik **Pasang konektor otomatis** > pilih akun Google > centang semua izin | Di Drive pemilik dibuat folder `ARsitu Collect / <nama proyek>`, spreadsheet data, proyek Apps Script terikat ke spreadsheet berisi kode Konektor, lalu diterbitkan sebagai aplikasi web (*Jalankan sebagai: pemilik*, *Akses: Siapa saja*) |
| 3 | Klik **Izinkan konektor** > pilih akun > (bila muncul peringatan) *Lanjutan > Buka ... (tidak aman)* > **Izinkan** > tutup tab "Konektor Data siap ✓" | Lembar & folder berkas disiapkan; aplikasi mendeteksi konektor sudah aktif, mengikatnya ke proyek, dan menyimpan URL-nya di server pusat. Status menjadi **Terhubung** |

Waktu ±1 menit. Pemilik tidak perlu membuka spreadsheet, menyalin URL, atau membuat deployment sendiri.

**Pembaruan kode konektor** juga otomatis: setelah admin memperbarui `server/Konektor.gs` di repo, pemilik proyek melihat
"Pembaruan tersedia" di Pengaturan dan cukup menekan **Perbarui kode konektor**. URL konektor tetap sama.

> Perlu diketahui: skrip yang dipasang adalah milik pemilik proyek, sehingga Google menampilkan peringatan "belum diverifikasi" saat
> pemilik mengizinkannya. Ini wajar untuk skrip milik sendiri dan hanya terjadi sekali per proyek.
> Akun Google Workspace kantor/kampus bisa saja dibatasi admin domainnya (Apps Script API atau aplikasi web "Siapa saja"). Bila
> begitu, pakai akun Gmail pribadi atau cara manual.

### 5.2 Cara manual (cadangan)

Dipakai bila pemasangan otomatis tidak tersedia (tanpa Client ID, atau Apps Script API diblokir). Admin menyiapkan template **sekali**:

1. Dengan akun admin, buat Google Spreadsheet baru bernama **ARsitu Collect – Data Proyek**.
2. **Ekstensi > Apps Script**. Ganti isi `Code.gs` dengan `konektor/Konektor.gs`; tampilkan manifes dan ganti isinya dengan `konektor/appsscript.json`.
3. Isi URL server pusat di baris atas `Konektor.gs`: `var CENTRAL_URL = 'https://script.google.com/macros/s/AKfy.../exec';`
4. Simpan. **Jangan** menjalankan `siapkanKonektor` dan jangan membuat deployment di template.
5. Tulis petunjuk singkat di sel A1: *"Setelah disalin: muat ulang, menu ARsitu > 1. Siapkan konektor."*
6. **Bagikan** > *Siapa saja yang memiliki link > Pelihat*. Salin URL, ganti akhiran `/edit...` dengan `/copy`, isi ke `collectTemplateUrl` di `config.js`.

Pemilik proyek lalu mengikuti 4 langkah di aplikasi (bagian *Cara manual*): salin template > menu ARsitu > Siapkan konektor >
Terapkan sebagai Aplikasi web (Saya / Siapa saja) > tempel URL `/exec` > Hubungkan. Satu salinan untuk satu proyek.

## 5A. Konektor Data ARsitu Meta

Review tim di ARsitu Meta memakai cara yang sama dengan Collect: aplikasi memasang `server/KonektorMeta.gs` di Drive **pemilik review**
(folder `ARsitu Meta / <nama review>` berisi spreadsheet dan folder full-text). Langkahnya di Meta > review > **Pengaturan > Penyimpanan**:
aktifkan Apps Script API, **Pasang konektor otomatis**, lalu **Izinkan konektor**. Cara manual juga tersedia di layar yang sama
(tombol **Salin kode konektor**: buat spreadsheet baru, Ekstensi > Apps Script, tempel kode, isi `CENTRAL_URL`, terapkan sebagai
Aplikasi web *Saya / Siapa saja*, tempel URL `/exec`). Admin tidak perlu membuat template untuk Meta.

Peran anggota review: **Reviewer utama** (impor, pengaturan, resolusi konflik, konsensus ekstraksi), **Reviewer** (skrining blind,
ekstraksi, risiko bias), **Pengamat** (melihat). Suara reviewer lain tidak dikirim ke reviewer sampai keputusan final, sehingga skrining tetap blind.

Review **lokal** (tanpa konektor) tersimpan di browser dan dapat dicadangkan ke berkas. Paket Gratis Meta: 1 review tim (300 referensi,
2 anggota) dan 1 review lokal. Batasnya diatur di lembar **pengaturan**: `free_meta_projects`, `free_meta_records`, `free_meta_members`
dan versi `pro_meta_...`.

## 6. Mayar.id (pembayaran)

### 6.1 Membuat produk
Buat **36 produk**: 28 sesuai `daftar-produk-mayar.csv` ditambah 8 produk Meta baru (`ARsitu Meta 1 bulan`, `3 bulan`, `6 bulan`, `12 bulan`, dan `ARsitu Bundling Stats + Meta 1/3/6/12 bulan`) (Produk Digital / Payment Link). **Nama produk harus sama persis** dengan kolom
`nama_id` di lembar **paket** (mis. `ARsitu Bundling Collect + Stats 3 bulan`), karena server mencocokkan pembayaran dengan:
1. `id_produk_mayar` (bila diisi), lalu
2. nama produk yang sama persis dengan `nama_id`/`nama_en`, lalu
3. harga, hanya bila harga itu unik (karena banyak paket berharga sama, jangan mengandalkan cara ini).

Setelah produk dibuat, isi di lembar **paket**:
* `tautan_mayar`: link checkout produk (mis. `https://namatoko.myr.id/pl/arsitu-stats-1-bulan`). Aplikasi menambahkan `?email=<email akun>` otomatis.
* `id_produk_mayar` (disarankan): ID produk dari Mayar, agar pencocokan tidak bergantung pada nama.

Kolom lain di lembar **paket**:

| Kolom | Arti |
|---|---|
| `kode` | kode unik paket (jangan diubah setelah ada transaksi) |
| `modul` | `collect`, `stats`, `q`, `meta`, gabungan `collect+stats`, `collect+q`, `stats+q`, `stats+meta`, atau `all` (keempat modul) |
| `bulan` | lama aktif (1, 3, 6, 12) |
| `harga`, `harga_coret` | harga jual & harga sebelum diskon (opsional) |
| `aktif` | `tidak` untuk menyembunyikan paket |
| `unggulan` | `ya` untuk menandai paket |

Perubahan harga tampil di website dalam ±5 menit (cache server).

Harga bawaan (silakan ubah):

| Paket | 1 bulan | 3 bulan | 6 bulan | 12 bulan |
|---|---|---|---|---|
| Satu modul (Collect / Stats / Q / Meta) | 30.000 | 79.000 | 149.000 | 249.000 |
| Bundling 2 modul | 50.000 | 135.000 | 249.000 | 419.000 |
| All-in (4 modul) | 70.000 | 189.000 | 349.000 | 579.000 |

### 6.2 Webhook
1. Mayar > **Integrasi > Webhook** > tempel URL webhook dari log `setup()`:
   `https://script.google.com/macros/s/AKfy.../exec?a=mayar&key=<WEBHOOK_KEY>`
2. Klik **Test** di Mayar. Server menjawab `{"ok":true,...,"test":true}`.
3. Cek status kapan saja dengan membuka URL webhook yang sama di browser (GET): menampilkan status kunci, lembar, dan webhook terakhir yang masuk.
4. Dari editor, fungsi **cekWebhook** mengirim payload uji ke URL server sendiri dan menulis hasilnya di log.

Mayar umumnya hanya menyimpan **satu** URL webhook per akun. Semua modul ARsitu memakai server pusat yang sama, jadi satu URL cukup.

### 6.3 Alur pembayaran
Pengguna memilih paket di website (harus masuk dulu) > halaman Mayar terbuka dengan email akunnya > setelah bayar, Mayar mengirim
webhook > server mencatat di lembar **pembayaran** (`status = diterapkan`) dan menambah masa aktif modul di lembar **pengguna**
(dihitung dari sisa masa aktif bila masih berlaku). Pengguna menekan **Periksa status pembayaran** di Area Member.

Status `perlu dicek` berarti paket tidak dikenali atau verifikasi API gagal. Periksa transaksinya di Mayar, lalu aktifkan manual (bagian 7).

---

## 7. Pekerjaan admin sehari-hari

Jalankan dari editor Apps Script server pusat (pilih fungsi, ubah argumen di kode pemanggil sementara, atau pakai *Run* dengan fungsi pembungkus):

| Fungsi | Contoh | Fungsi |
|---|---|---|
| `beriAkses(email, modul, bulan)` | `beriAkses('rita@gmail.com', 'all', 12)` | Memberi/memperpanjang langganan manual (transfer manual, hibah, uji coba) |
| `blokirPengguna(email)` | `blokirPengguna('spam@x.com')` | Menonaktifkan akun dan mengakhiri semua sesinya |
| `bukaBlokir(email)` | | Mengaktifkan kembali |
| `cekWebhook()` | | Menguji webhook Mayar |
| `setup()` | | Aman dijalankan ulang; hanya menambah lembar/kunci yang belum ada |

Cara cepat menjalankan fungsi berargumen: tambahkan sementara di bawah kode
`function jalankan() { beriAkses('rita@gmail.com', 'all', 12); }`, pilih **jalankan** > Jalankan, lalu hapus lagi.

Lembar yang berguna:
* **dasbor**: kunjungan, pengguna, langganan aktif per modul, proyek, pendapatan per bulan & per paket, aktivitas per modul.
* **pengaturan**: batas paket Collect (`free_collect_projects`, `free_collect_forms`, `free_collect_members`, versi `pro_...`) dan `wajib_verifikasi_email`.
* **lembaga**: satu baris per lembaga (pemilik, pengelola, kode redeem, domain, NPWP, status). Ubah `status` menjadi `nonaktif` untuk menghentikan akses semua anggotanya (atau lewat tab Admin).
* **lembaga_paket**: paket kursi per lembaga (kuota, mulai, sampai, nilai, jenis `baru`/`perpanjang`/`tambah`, nomor kuitansi). Kursi aktif = jumlah kuota paket yang sedang berjalan. Paket dari Mayar ditambahkan otomatis; penawaran khusus lewat tab Admin > **Buat lembaga** atau **Tambah paket**.
* **lembaga_anggota**: anggota (`email`, `kode`, `domain`) dengan status `aktif`, `dihapus`, atau `keluar`. Urutan kursi mengikuti kolom `waktu`.
* **penawaran**: permintaan penawaran lembaga (lebih dari 100 akun). Ubah status di tab Admin.
* Cara Mayar mengenali transaksi lembaga: produk dengan `kuota_akun` > 0. Bila pembeli menekan **Perpanjang/Tambah kuota** di dasbor lembaga, server mencatat niatnya selama 3 hari; tanpa niat, pembeli yang mengelola tepat satu lembaga dianggap memperpanjang, selain itu lembaga baru dibuat.
* **referal**: satu baris per transaksi teman yang menghasilkan bonus (pengajak, teman, paket, jumlah, `uang`/`masa`, komisi, hari). Ubah `status` menjadi `dibatalkan` untuk membatalkan bonus uang (misalnya transaksi direfund); bonus masa aktif yang sudah diberikan perlu dikurangi manual di kolom `..._sampai`.
* **penarikan**: permintaan penarikan saldo. Proses lewat website: Area Member > tab **Admin** (hanya email di `ADMIN_EMAILS`) > transfer manual > **Sudah ditransfer** (isi nomor referensi) atau **Tolak** (wajib alasan, saldo kembali). Pengguna dan admin menerima email.
* **pengaturan** (Ajak Teman): `ref_aktif` (ya/tidak), `ref_persen` (5), `ref_min_tarik` (100000), `ref_bulan` (12), `ref_hari_persen` (10), `ref_hari_min` (3). Perubahan berlaku untuk transaksi berikutnya (cache ±5 menit).
* **pengaturan** (Meta): `free_meta_projects`, `free_meta_records`, `free_meta_members`, `pro_meta_projects`, `pro_meta_records`, `pro_meta_members`.
* **pengguna**: kolom `collect_sampai`, `stats_sampai`, `q_sampai`, `meta_sampai` boleh diedit langsung bila perlu (format tanggal).
* **proyek / anggota**: daftar proyek Collect dan review Meta (kolom `modul`) beserta anggotanya (tanpa data penelitian).

---

## 8. Daftar uji sebelum diluncurkan

- [ ] `.../exec` menampilkan `{"ok":true,"app":"ARsitu server"...}`
- [ ] Website terbuka; tombol **Masuk** > daftar dengan email > kode verifikasi diterima di email > masuk
- [ ] **Lanjutkan dengan Google** berhasil (Client ID & origins benar)
- [ ] Area Member menampilkan 4 modul berstatus Gratis
- [ ] Buka `/stats/` dan `/q/`: sudah masuk otomatis (login tunggal); akun Google menyimpan ke Drive
- [ ] Collect: buat proyek > Pengaturan > aktifkan Apps Script API > **Pasang konektor otomatis** > **Izinkan konektor** > muncul "Terhubung"; folder `ARsitu Collect / <proyek>` ada di Drive
- [ ] Buat formulir dari templat > Aktif > isi sebagai koordinator > respons muncul di lembar `data_<id>` spreadsheet salinan
- [ ] Tambah anggota (email lain) sebagai enumerator > masuk dengan email itu > proyek muncul > isi formulir (coba mode pesawat: jawaban masuk antrean lalu terkirim saat online)
- [ ] Aktifkan **Pengisian publik** > tandai formulir publik > buka tautan di jendela samaran > kirim jawaban
- [ ] Dasbor, Data (ekspor CSV/Excel), **Analisis di Stats**, papan **Tugas** berfungsi
- [ ] Mayar: Test webhook OK > beli paket termurah dengan email akun > modul aktif otomatis > tercatat di lembar pembayaran
- [ ] Paket gratis Collect membatasi: proyek ke-2 dan formulir ke-2 ditolak dengan ajakan upgrade
- [ ] Lembaga: beli paket lembaga 10 akun > Area Member > Lembaga > tambah 2 email > salin link kode > akun lain bergabung lewat link > tab Langganan menunjukkan "dari Langganan Institusi" > unduh kuitansi PDF
- [ ] Ajak Teman: akun A membuka Area Member > Ajak Teman > salin link > akun B mendaftar lewat link itu di jendela samaran > B membeli paket > A melihat bonus > pilih Bonus uang > setelah saldo cukup, ajukan penarikan > admin menandai Sudah ditransfer di tab Admin
- [ ] Meta: buat review tim > Pengaturan > pasang konektor > impor berkas RIS > undang reviewer > dua akun memberi suara berbeda > konflik muncul untuk reviewer utama > PRISMA dan analisis tampil

---

## 9. Pemecahan masalah

| Gejala | Penyebab & solusi |
|---|---|
| Website: "Server ARsitu belum diatur" | `serverUrl` di `config.js` kosong/salah. Pakai URL `/exec` (bukan `/dev`). |
| Jawaban server berupa halaman HTML / CORS error | Deployment belum **Siapa saja**, atau memakai versi lama. Terapkan > Kelola deployment > Edit > Versi baru. |
| Login Google: `AUTH_CLIENT` | `CLIENT_ID` di Kode.gs berbeda dengan `googleClientId` di config.js, atau belum dibuat versi deployment baru. |
| Login Google: popup "origin_mismatch" | Tambahkan alamat situs ke *Authorized JavaScript origins* (tanpa path, tanpa garis miring akhir). Tunggu ±5 menit. |
| Login Google hanya bisa untuk akun tertentu | OAuth consent screen masih *Testing*. Klik **Publish app**. |
| Kode verifikasi tidak sampai | Cek folder Spam; kuota MailApp habis (100/hari). Lihat bagian 1. |
| Collect: "Apps Script API belum aktif" | Pemilik proyek mengaktifkannya di <https://script.google.com/home/usersettings>, tunggu 1–2 menit, ulangi. |
| Collect: "Izin Google belum lengkap" | Ulangi dan centang semua kotak izin di jendela Google. Pastikan Apps Script API aktif di project Google Cloud (bagian 3, langkah 2) dan scope `script.projects`/`script.deployments` terdaftar. |
| Collect: menunggu terlalu lama setelah "Izinkan konektor" | Pop-up diblokir atau belum menekan Izinkan. Alternatif: tautan "buka editor skrip" di aplikasi > jalankan `siapkanKonektor` > Izinkan. |
| Collect: "Konektor belum berisi alamat server pusat" | Cara manual: `CENTRAL_URL` kosong di template/salinan. Isi, simpan, buat versi deployment baru. |
| Collect: "spreadsheet konektor sudah terhubung ke proyek lain" | Satu salinan hanya untuk satu proyek. Buat salinan template baru. |
| Collect: konektor menjawab tidak benar | URL bukan `/exec`, akses bukan "Siapa saja", atau pemilik belum menjalankan **Siapkan konektor**. |
| Anggota tidak melihat proyek | Email anggota harus sama persis dengan email login. Akses diperbarui paling lambat 10 menit (cache konektor). |
| Pembayaran "perlu dicek" | Nama produk Mayar tidak sama dengan `nama_id`, atau `id_produk_mayar` salah. Perbaiki lembar paket, lalu `beriAkses` manual. |
| Pembayaran tidak tercatat sama sekali | URL webhook salah/kunci beda. Buka URL webhook di browser untuk diagnosis; lihat `webhook_terakhir`. |
| Semua pengguna tiba-tiba keluar | `SESSION_SECRET` berubah. Biarkan; pengguna cukup masuk lagi. |

---

## 10. Keamanan & privasi

* Sesi: token bertanda tangan HMAC-SHA256, berlaku 30 hari; dicabut saat ganti kata sandi atau "Keluar dari semua perangkat".
* Kata sandi: hash HMAC-SHA256 berulang dengan *salt* per pengguna dan *pepper* rahasia; batas 8 percobaan per 15 menit.
* Pendaftaran email memerlukan kode verifikasi 6 angka, sehingga tidak ada yang bisa mendaftarkan email milik orang lain.
* Konektor memeriksa peran pada setiap permintaan (koordinator, manajer data, enumerator, pengamat); enumerator hanya melihat jawabannya sendiri.
* Pengisian publik hanya bila **proyek** dan **formulir** sama-sama diizinkan; dibatasi ±600 kiriman/10 menit per konektor.
* Jawaban yang dihapus disalin ke lembar `terhapus` di spreadsheet pemilik.
* Admin: aktifkan verifikasi 2 langkah pada akun Google admin, dan jangan membagikan spreadsheet **ARsitu Server**.
