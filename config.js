// ARsitu: pengaturan website / website settings.
// Ubah berkas ini langsung di GitHub (ikon pensil), lalu Commit. Satu berkas ini dipakai oleh portal, Collect, Stats, Q, dan Meta.
window.ARSITU_CONFIG = {
  // 1) OAuth Client ID Google untuk "Lanjutkan dengan Google" (lihat PEDOMAN-SERVER.md bagian 3).
  //    Contoh: '1234567890-abcdefg.apps.googleusercontent.com'. Bila kosong: hanya email + kata sandi.
  googleClientId: '350238303168-qdd34njge8tjj0j55vs39eojhdd5mmn5.apps.googleusercontent.com',

  // 2) URL Aplikasi web server pusat ARsitu (Apps Script, berakhiran /exec). Lihat PEDOMAN-SERVER.md bagian 2.
  //    Bila kosong: login, langganan, dan proyek Collect tidak aktif (mode uji coba lokal).
  serverUrl: 'https://script.google.com/macros/s/AKfycbxfBhXl-b1ltCm8iZWyBHHS5Zt9UVj1l75e6TPQ521T39qYzKSITuVADhWvsxt-Al4N/exec',

  // 3) Konektor Data ARsitu Collect. Pemasangan OTOMATIS memakai googleClientId di atas (PEDOMAN-SERVER.md bagian 5).
  //    collectTemplateUrl hanya untuk cara MANUAL (cadangan): 'https://docs.google.com/spreadsheets/d/XXXXXXXX/copy'
  collectTemplateUrl: 'https://docs.google.com/spreadsheets/d/1s2aaAO45wzS-qMIeeotSEL_tz7kmVeVXex3489YXHp8/copy?usp=sharing',
  //    Opsional: tombol "pilih folder lain" (Google Picker). Isi API key & nomor project Google Cloud (PEDOMAN-SERVER.md bagian 3, langkah 6).
  googleApiKey: 'AIzaSyAtbhLozMZkBFUaweQXA0FlXm3Vso5323E',
  googleAppId: '350238303168',

  // 4) Alamat resmi website (dipakai untuk tautan bagikan, sitasi, undangan). Akhiri dengan garis miring.
  publicUrl: 'https://arsitu.com/',

  // 5) Batas paket gratis Stats dan Q (batas Collect diatur di lembar "pengaturan" server).
  free: {
    stats: { rows: 30 },
    q: { projects: 1, sources: 3, words: 10000, mediaMinutes: 10 },
    collect: { projects: 1, forms: 1, members: 50 }
  },

  // 6) Kontak (opsional) untuk tombol bantuan: nomor WhatsApp (format 62…) dan email.
  contact: { whatsapp: '', email: '' },

  // 7) DOI Zenodo ARsitu (dialog Kutip di Stats dan Q, menu Tentang, footer portal). Kosongkan bila belum ada.
  doi: '10.5281/zenodo.24861373',
  zenodoUrl: 'https://zenodo.org/records/24861373',

  // 8) Video tutorial YouTube per modul: tampil di beranda (tab per modul), tombol "Tutorial" di menu atas setiap modul,
  //    dan kartu video di halaman awal modul. Isi ID video, yaitu bagian setelah youtu.be/ atau watch?v=.
  //    Kosongkan ('') untuk menyembunyikan video modul itu. en: ID video versi bahasa Inggris (bila kosong, memakai video Indonesia).
  tutorial: {
    collect: 'KUmnmntO6Ec',
    stats: 'JaLDVrdnCjU',
    q: 'OGgHb2bAzHk',
    meta: 'K21I-p-t-HI',
    en: { collect: '', stats: '', q: '', meta: '' }
  }

  // Harga dan tautan pembayaran Mayar diatur di lembar "paket" pada spreadsheet server (bukan di sini).
};
