/*
 * ARsitu: single sign-on client shared by the portal, ARsitu Collect, ARsitu Stats and ARsitu Q.
 *
 * One session for every module: the signed session from the ARsitu server is kept in localStorage
 * ("arsitu.session"), so signing in once (Google, or email + password) opens all modules on this site.
 * The Google access token (scope drive.file) stays in sessionStorage ("arsitu.gtoken") and is used only by the
 * browser to read and write the user's own Google Drive; it is sent to the ARsitu server once, at sign-in,
 * so the server can confirm the email address with Google.
 *
 * Copyright (c) 2026 Anom Harjana & Rita Primayuni.
 */
(function (root) {
  'use strict';
  var CFG = root.ARSITU_CONFIG || {};
  var KEY = 'arsitu.session', GKEY = 'arsitu.gtoken', GREM = 'arsitu.google', LKEY = 'arsitu.lang';
  var SCOPES = 'https://www.googleapis.com/auth/drive.file openid email profile';
  var MODULES = {
    collect: { name: 'ARsitu Collect', path: 'collect/', short: 'C', id: 'Formulir, pengumpulan data lapangan, dasbor & manajemen proyek', en: 'Forms, field data collection, dashboards & project management' },
    stats: { name: 'ARsitu Stats', path: 'stats/', short: 'S', id: 'Analisis data kuantitatif', en: 'Quantitative data analysis' },
    q: { name: 'ARsitu Q', path: 'q/', short: 'Q', id: 'Analisis data kualitatif', en: 'Qualitative data analysis' },
    meta: { name: 'ARsitu Meta', path: 'meta/', short: 'M', id: 'Systematic review & meta-analisis', en: 'Systematic review & meta-analysis' }
  };

  // site root (folder that holds config.js), worked out from this script's own URL
  var BASE = (function () {
    try {
      var s = document.currentScript && document.currentScript.src;
      if (s) return s.replace(/assets\/js\/arsitu\.js(\?.*)?$/, '');
    } catch (e) { /* ignore */ }
    return CFG.publicUrl || '/';
  })();

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } return null; }
  function sstore(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } return null; }

  // ---------------------------------------------------------------- language (shared by all modules)
  function lang() { var l = store(LKEY) || store('pjs.lang') || store('pjq.lang') || 'id'; return l === 'en' ? 'en' : 'id'; }
  function setLang(l) { l = l === 'en' ? 'en' : 'id'; store(LKEY, l); store('pjs.lang', l); store('pjq.lang', l); document.documentElement.lang = l; emit('lang', l); return l; }
  function L(id, en) { return lang() === 'en' ? (en === undefined ? id : en) : id; }

  // ---------------------------------------------------------------- events
  var listeners = {};
  function on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }
  function emit(ev, x) { (listeners[ev] || []).forEach(function (fn) { try { fn(x); } catch (e) { /* ignore */ } }); }
  root.addEventListener && root.addEventListener('storage', function (e) { if (e.key === KEY) emit('session', session()); if (e.key === LKEY) emit('lang', lang()); });

  // ---------------------------------------------------------------- session
  function session() { try { var s = JSON.parse(store(KEY) || 'null'); return s && s.token ? s : null; } catch (e) { return null; } }
  function saveSession(s) { store(KEY, s ? JSON.stringify(s) : null); emit('session', s); return s; }
  function applyUser(u, token) {
    var cur = session();
    var s = { token: token || (cur && cur.token), email: u.email, name: u.name || '', picture: u.picture || '', method: u.method || '', hasPassword: !!u.hasPassword,
      google: !!u.google, admin: !!u.admin, modules: u.modules || {}, created: u.created || '', checkedAt: Date.now() };
    return saveSession(s);
  }
  function active(mod, s) {
    s = s || session();
    var m = s && s.modules && s.modules[mod];
    return !!(m && m.until && new Date(m.until).getTime() > Date.now());
  }
  function until(mod, s) { s = s || session(); var m = s && s.modules && s.modules[mod]; return m && m.until ? m.until : ''; }
  function daysLeft(mod) { return active(mod) ? Math.max(0, Math.ceil((new Date(until(mod)).getTime() - Date.now()) / 864e5)) : 0; }

  function serverUrl() { return CFG.serverUrl || ''; }
  function post(body) {
    var url = serverUrl();
    if (!url) return Promise.reject(new Error('NO_SERVER'));
    var s = session();
    if (body.session === true) body.session = s ? s.token : '';
    body.lang = body.lang || lang();
    // text/plain keeps the request "simple" (no CORS preflight), which Apps Script web apps need
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' })
      .then(function (r) { return r.json(); }, function () { throw new Error('NETWORK'); })
      .then(function (j) {
        if (!j || j.ok === false) {
          var err = new Error((j && j.error) || 'SERVER');
          if (j && /^(SESSION|AUTH_BLOCKED)/.test(j.error)) { saveSession(null); }
          throw err;
        }
        return j;
      });
  }

  // ---------------------------------------------------------------- Google (Identity Services, token model)
  var gis = null, tokenClient = null, pending = null;
  function loadGis() {
    if (gis) return gis;
    gis = new Promise(function (resolve, reject) {
      if (root.google && root.google.accounts && root.google.accounts.oauth2) return resolve();
      var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = function () { resolve(); }; s.onerror = function () { gis = null; reject(new Error('GIS_LOAD')); };
      document.head.appendChild(s);
    });
    return gis;
  }
  function gToken() { try { var t = JSON.parse(sstore(GKEY) || 'null'); return t && t.expires > Date.now() + 60000 ? t : null; } catch (e) { return null; } }
  function requestGoogleToken(prompt) {
    if (!CFG.googleClientId) return Promise.reject(new Error('NO_CLIENT_ID'));
    return loadGis().then(function () {
      return new Promise(function (resolve, reject) {
        pending = { resolve: resolve, reject: reject };
        if (!tokenClient) tokenClient = root.google.accounts.oauth2.initTokenClient({
          client_id: CFG.googleClientId, scope: SCOPES,
          callback: function (r) {
            var p = pending; pending = null; if (!p) return;
            if (r.error) return p.reject(new Error(r.error_description || r.error));
            var t = { token: r.access_token, expires: Date.now() + (Number(r.expires_in) || 3600) * 1000, email: '' };
            p.resolve(t);
          },
          error_callback: function (e) { var p = pending; pending = null; if (p) p.reject(new Error(e && e.type === 'popup_closed' ? 'POPUP_CLOSED' : (e && e.message) || 'GOOGLE_FAILED')); }
        });
        tokenClient.requestAccessToken({ prompt: prompt });
      });
    }).then(function (t) {
      return fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + t.token } })
        .then(function (r) { return r.ok ? r.json() : {}; }).then(function (info) {
          t.email = info.email || ''; sstore(GKEY, JSON.stringify(t)); store(GREM, '1'); return t;
        });
    });
  }
  // Extra Google permissions requested only when a feature needs them (e.g. installing the Collect Data Connector).
  // Returns { token, scope, email }. Must be started from a click (Google opens a popup).
  var extraClients = {}, extraTokens = {};
  function googleTokenFor(scopes) {
    if (!CFG.googleClientId) return Promise.reject(new Error('NO_CLIENT_ID'));
    var key = scopes.slice().sort().join(' '), hit = extraTokens[key];
    if (hit && hit.expires > Date.now() + 120000) return Promise.resolve(hit);
    return loadGis().then(function () {
      return new Promise(function (resolve, reject) {
        var c = extraClients[key] || (extraClients[key] = { pending: null, client: null });
        c.pending = { resolve: resolve, reject: reject };
        if (!c.client) c.client = root.google.accounts.oauth2.initTokenClient({
          client_id: CFG.googleClientId, scope: SCOPES + ' ' + key, include_granted_scopes: true,
          callback: function (r) {
            var p = c.pending; c.pending = null; if (!p) return;
            if (r.error) return p.reject(new Error(r.error_description || r.error));
            if (!root.google.accounts.oauth2.hasGrantedAllScopes.apply(null, [r].concat(scopes))) return p.reject(new Error('SCOPES_DENIED'));
            var t = { token: r.access_token, scope: r.scope, expires: Date.now() + (Number(r.expires_in) || 3600) * 1000 };
            extraTokens[key] = t;
            sstore(GKEY, JSON.stringify({ token: t.token, expires: t.expires, email: (gToken() || {}).email || '' })); // also good for Drive (drive.file)
            p.resolve(t);
          },
          error_callback: function (e) { var p = c.pending; c.pending = null; if (p) p.reject(new Error(e && e.type === 'popup_closed' ? 'POPUP_CLOSED' : (e && e.message) || 'GOOGLE_FAILED')); }
        });
        c.client.requestAccessToken({ prompt: '' });
      });
    }).then(function (t) {
      if (t.email) return t;
      return fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: 'Bearer ' + t.token } }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (i) { t.email = i.email || ''; return t; });
    });
  }
  function loginGoogle() {
    return requestGoogleToken(store(GREM) === '1' ? '' : 'consent').then(function (t) {
      return post({ a: 'login', accessToken: t.token }).then(function (j) { return applyUser(j.user, j.session); });
    });
  }

  // ---------------------------------------------------------------- account API
  var A = {
    config: CFG, base: BASE, modules: MODULES, L: L, lang: lang, setLang: setLang, on: on, emit: emit,
    session: session, signedIn: function () { return !!session(); }, email: function () { var s = session(); return s ? s.email : ''; },
    active: active, until: until, daysLeft: daysLeft, post: post, enabled: function () { return !!serverUrl(); },
    googleAvailable: function () { return !!CFG.googleClientId; },
    googleToken: function () { var t = gToken(); return t ? t.token : ''; },
    connectGoogle: function () { return requestGoogleToken(store(GREM) === '1' ? '' : 'consent'); },
    loginGoogle: loginGoogle, googleTokenFor: googleTokenFor, preloadGoogle: function () { return CFG.googleClientId ? loadGis().catch(function () {}) : Promise.resolve(); },
    loginPassword: function (email, password) { return post({ a: 'passwordLogin', email: email, password: password }).then(function (j) { return applyUser(j.user, j.session); }); },
    register: function (email, password, name) { return post({ a: 'register', email: email, password: password, name: name }).then(function (j) { if (j.session) applyUser(j.user, j.session); return j; }); },
    registerVerify: function (email, code) { return post({ a: 'registerVerify', email: email, code: code }).then(function (j) { return applyUser(j.user, j.session); }); },
    forgot: function (email) { return post({ a: 'forgot', email: email }); },
    reset: function (email, code, password) { return post({ a: 'reset', email: email, code: code, password: password }).then(function (j) { return applyUser(j.user, j.session); }); },
    refresh: function () { if (!session()) return Promise.resolve(null); return post({ a: 'me', session: true }).then(function (j) { return applyUser(j.user); }); },
    updateProfile: function (name) { return post({ a: 'updateProfile', session: true, name: name }).then(function (j) { return applyUser(j.user); }); },
    setPassword: function (old, pw) { return post({ a: 'setPassword', session: true, old: old, password: pw }).then(function (j) { return applyUser(j.user, j.session); }); },
    logoutAll: function () { return post({ a: 'logoutAll', session: true }).then(function () { A.logout(); }); },
    history: function () { return post({ a: 'history', session: true, all: true }); },
    plans: function () { return post({ a: 'plans' }).then(function (j) { return j; }); },
    log: function (type, detail, app) { if (!session() || !serverUrl()) return; post({ a: 'log', session: true, type: type, detail: String(detail || '').slice(0, 200), app: app || '' }).catch(function () {}); },
    logout: function () {
      var t = gToken();
      if (t && root.google && root.google.accounts && root.google.accounts.oauth2) { try { root.google.accounts.oauth2.revoke(t.token, function () {}); } catch (e) { /* ignore */ } }
      sstore(GKEY, null); store(GREM, null); store('pjs.google', null); store('pjq.google', null); sstore('pjs.gtoken', null); sstore('pjq.gtoken', null);
      saveSession(null);
    },
    payUrl: function (plan) {
      if (!plan || !plan.link) return '';
      var u = plan.link, e = A.email();
      if (e && !/[?&]email=/.test(u)) u += (u.indexOf('?') < 0 ? '?' : '&') + 'email=' + encodeURIComponent(e);
      return u;
    },
    errText: errText, loginDialog: loginDialog, rupiah: rupiah, fmtDate: fmtDate, avatar: avatar, moduleMenu: moduleMenu, logoHtml: logoHtml, icon: icon
  };

  function rupiah(x) { return 'Rp' + Math.round(Number(x) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function fmtDate(iso, withTime) {
    if (!iso) return '-'; var d = new Date(iso); if (isNaN(d.getTime())) return String(iso);
    try { return d.toLocaleDateString(lang() === 'en' ? 'en-GB' : 'id-ID', withTime ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return d.toISOString().slice(0, 10); }
  }
  var ERR = {
    NO_SERVER: ['Server ARsitu belum diatur (serverUrl di config.js).', 'The ARsitu server is not set up yet (serverUrl in config.js).'],
    NO_CLIENT_ID: ['Masuk dengan Google belum diatur (googleClientId di config.js).', 'Google sign-in is not set up yet (googleClientId in config.js).'],
    NETWORK: ['Tidak dapat menghubungi server. Periksa koneksi internet.', 'Cannot reach the server. Check your internet connection.'],
    POPUP_CLOSED: ['Jendela masuk Google ditutup.', 'The Google sign-in window was closed.'],
    EMAIL_INVALID: ['Alamat email tidak valid.', 'Invalid email address.'],
    PASSWORD_WEAK: ['Kata sandi minimal 8 karakter dan memuat huruf serta angka.', 'Passwords need at least 8 characters with letters and numbers.'],
    EMAIL_EXISTS: ['Email ini sudah terdaftar. Silakan masuk, atau pakai "Lupa kata sandi".', 'This email is already registered. Sign in, or use "Forgot password".'],
    LOGIN_FAILED: ['Email atau kata sandi salah. Akun Google? Pakai tombol "Masuk dengan Google".', 'Wrong email or password. Google account? Use "Sign in with Google".'],
    RATE_LIMIT: ['Terlalu banyak percobaan. Coba lagi 15 menit lagi.', 'Too many attempts. Try again in 15 minutes.'],
    CODE_WRONG: ['Kode salah. Periksa email Anda.', 'Wrong code. Check your email.'],
    CODE_EXPIRED: ['Kode sudah kedaluwarsa. Minta kode baru.', 'The code has expired. Request a new one.'],
    PASSWORD_OLD: ['Kata sandi lama salah.', 'The current password is wrong.'],
    AUTH_BLOCKED: ['Akun ini dinonaktifkan. Hubungi admin ARsitu.', 'This account is disabled. Contact the ARsitu admin.'],
    SESSION_EXPIRED: ['Sesi berakhir. Silakan masuk lagi.', 'Session expired. Please sign in again.'],
    SESSION_INVALID: ['Sesi tidak valid. Silakan masuk lagi.', 'Invalid session. Please sign in again.'],
    SESSION_REVOKED: ['Anda telah keluar dari semua perangkat. Silakan masuk lagi.', 'You were signed out everywhere. Please sign in again.'],
    LIMIT_RECORDS: ['Batas jumlah referensi pada paket ini tercapai. Upgrade ARsitu Meta (atau All-in) untuk menambah referensi.', 'Reference limit of this plan reached. Upgrade ARsitu Meta (or All-in) for more references.'],
    REASON_REQUIRED: ['Pilih alasan eksklusi.', 'Choose an exclusion reason.'],
    STAGE_CLOSED: ['Referensi ini sudah diputuskan pada tahap ini. Muat ulang untuk melihat status terbaru.', 'This record was already decided at this stage. Reload to see its current status.'],
    BACKUP_INVALID: ['Berkas ini bukan cadangan ARsitu Meta.', 'This file is not an ARsitu Meta backup.'],
    AI_NO_KEY: ['Isi API key di Pengaturan > Bantuan skrining (AI).', 'Enter an API key in Settings > Screening assistance (AI).'],
    AI_FORMAT: ['Jawaban AI tidak terbaca. Coba lagi atau ganti model.', 'The AI answer could not be read. Try again or change the model.'],
    TOO_BIG: ['Data terlalu besar untuk satu entri.', 'The data are too large for one entry.'],
    FILE_TOO_BIG: ['Berkas terlalu besar (maksimal 25 MB).', 'The file is too large (25 MB at most).'],
    SESSION_MISSING: ['Silakan masuk untuk membuka review tim.', 'Please sign in to open the team review.'],
    LIMIT_PROJECTS: ['Batas jumlah proyek pada paket Anda tercapai. Upgrade modul ini (atau All-in) untuk menambah proyek.', 'Project limit of your plan reached. Upgrade this module (or All-in) for more projects.'],
    LIMIT_FORMS: ['Batas jumlah formulir pada paket ini tercapai. Upgrade ARsitu Collect untuk menambah formulir.', 'Form limit of this plan reached. Upgrade ARsitu Collect for more forms.'],
    LIMIT_MEMBERS: ['Batas jumlah anggota/enumerator pada paket ini tercapai.', 'Member/enumerator limit of this plan reached.'],
    FORBIDDEN: ['Anda tidak memiliki akses untuk tindakan ini.', 'You do not have access to do this.'],
    NOT_FOUND: ['Data tidak ditemukan.', 'Not found.'],
    MEMBER_EXISTS: ['Email ini sudah menjadi anggota proyek.', 'This email is already a project member.'],
    CONNECTOR_URL: ['URL konektor harus berupa URL Aplikasi web Apps Script yang berakhiran /exec.', 'The connector URL must be an Apps Script web app URL ending in /exec.'],
    NOT_BOUND: ['Konektor Data belum dihubungkan ke proyek ini.', 'The Data Connector is not linked to this project yet.'],
    ALREADY_BOUND: ['Spreadsheet konektor ini sudah terhubung ke proyek lain. Buat salinan template baru.', 'This connector spreadsheet is linked to another project. Make a new copy of the template.'],
    CENTRAL_URL_EMPTY: ['Konektor belum berisi alamat server pusat ARsitu (CENTRAL_URL). Salin ulang template terbaru.', 'The connector has no ARsitu central server URL (CENTRAL_URL). Copy the latest template.'],
    WRONG_PROJECT: ['Konektor ini milik proyek lain.', 'This connector belongs to another project.'],
    SCOPES_DENIED: ['Izin Google belum lengkap. Ulangi dan centang semua izin yang diminta.', 'Not all Google permissions were granted. Try again and tick every permission requested.'],
    SCRIPT_API_OFF: ['Apps Script API di akun Google Anda belum aktif (lihat langkah 1).', 'The Apps Script API is not turned on in your Google account (see step 1).'],
    AUTH_PENDING: ['Konektor belum diizinkan. Klik "Izinkan konektor" dan selesaikan jendela Google.', 'The connector is not authorised yet. Click "Authorise connector" and finish the Google window.']
  };
  function errText(e) { var m = String((e && e.message) || e || ''); var k = m.split(':')[0]; return ERR[k] ? L(ERR[k][0], ERR[k][1]) : m || L('Terjadi kesalahan.', 'Something went wrong.'); }

  // ---------------------------------------------------------------- small DOM helpers
  function el(tag, attrs) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'text') n.textContent = v; else if (k === 'html') n.innerHTML = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) { var c = arguments[i]; if (c === null || c === undefined || c === false) continue; if (Array.isArray(c)) c.forEach(function (x) { if (x) n.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); }); else n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }
    return n;
  }
  var ICONS = {
    google: '<svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>'
  };
  function icon(n) { return ICONS[n] || ''; }
  function logoHtml(kind) { return '<img class="ars-logo" src="' + BASE + 'assets/img/' + (kind === 'white' ? 'logo-utama-putih.png' : 'logo-utama.png') + '" alt="ARsitu">'; }
  function avatar(s, size) {
    s = s || session(); size = size || 30;
    var a = el('span', { class: 'ars-avatar', style: 'width:' + size + 'px;height:' + size + 'px;border-radius:50%;display:inline-grid;place-items:center;background:#0E8C86;color:#fff;font:600 ' + Math.round(size * 0.42) + 'px Sora,Inter,sans-serif;overflow:hidden;flex:none' });
    var ini = String((s && (s.name || s.email)) || '?').trim().split(/[\s@._-]+/).filter(Boolean).map(function (x) { return x.charAt(0); }).slice(0, 2).join('').toUpperCase();
    if (s && s.picture) { var im = el('img', { src: s.picture, alt: '', referrerpolicy: 'no-referrer', style: 'width:100%;height:100%;object-fit:cover' }); im.onerror = function () { im.remove(); a.textContent = ini; }; a.appendChild(im); }
    else a.textContent = ini;
    return a;
  }
  // module switcher shown in every app's top bar
  function moduleMenu(current) {
    // The menu is attached to <body> with fixed positioning so that it is never clipped by a scrolling or
    // overflow-hidden top bar; on small screens it opens as a bottom sheet with a backdrop.
    var wrap = el('div', { class: 'ars-switch' });
    var btn = el('button', { type: 'button', class: 'ars-switch-btn', title: L('Modul ARsitu', 'ARsitu modules'), 'aria-label': L('Modul ARsitu', 'ARsitu modules'), 'aria-haspopup': 'menu', 'aria-expanded': 'false', html: icon('grid') });
    var menu = null, back = null;
    function close() { if (menu) { menu.remove(); menu = null; } if (back) { back.remove(); back = null; } btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', close); }
    function outside(e) { if (menu && !menu.contains(e.target) && !btn.contains(e.target)) close(); }
    function onKey(e) { if (e.key === 'Escape') { close(); btn.focus(); } }
    btn.addEventListener('click', function () {
      if (menu) return close();
      var sheet = window.innerWidth <= 640 || window.innerHeight <= 480;
      menu = el('div', { class: 'ars-switch-menu' + (sheet ? ' sheet' : ''), role: 'menu' },
        sheet ? el('div', { class: 'ars-switch-head' }, el('strong', { text: L('Modul ARsitu', 'ARsitu modules') }), el('button', { type: 'button', class: 'ars-switch-x', 'aria-label': L('Tutup', 'Close'), text: '×', onclick: close })) : null,
        el('a', { href: BASE, role: 'menuitem' }, el('span', { class: 'ars-dot home', text: 'AR' }), el('span', null, L('Beranda ARsitu', 'ARsitu home'), el('small', { text: L('Akun, langganan & bantuan', 'Account, plans & help') }))),
        Object.keys(MODULES).map(function (k) {
          var m = MODULES[k];
          return el('a', { href: BASE + m.path, role: 'menuitem', 'aria-current': k === current ? 'page' : null, style: k === current ? 'background:#E6F3F2' : null },
            el('span', { class: 'ars-dot ' + k, text: m.short }), el('span', null, m.name, el('small', { text: L(m.id, m.en) })));
        }));
      if (sheet) { back = el('div', { class: 'ars-switch-back', onclick: close }); document.body.appendChild(back); }
      document.body.appendChild(menu);
      if (!sheet) {
        var r = btn.getBoundingClientRect(), mw = menu.offsetWidth, mh = menu.offsetHeight;
        var left = Math.max(8, Math.min(r.left, window.innerWidth - mw - 8)), top = r.bottom + 6;
        if (top + mh > window.innerHeight - 8) top = Math.max(8, window.innerHeight - mh - 8);
        menu.style.left = left + 'px'; menu.style.top = top + 'px';
      }
      btn.setAttribute('aria-expanded', 'true');
      setTimeout(function () { document.addEventListener('pointerdown', outside, true); document.addEventListener('keydown', onKey, true); window.addEventListener('resize', close); var f = menu && menu.querySelector('a'); if (f) f.focus(); }, 0);
    });
    wrap.appendChild(btn);
    return wrap;
  }

  // ---------------------------------------------------------------- the login dialog (all modules)
  // opts: { why: text, tab: 'login'|'register', onDone(session) }  · resolves true when signed in
  function loginDialog(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var done = false, tab = opts.tab || 'login', step = 'main', email = '', box, body;
      var ov = el('div', { class: 'ars-overlay', role: 'dialog', 'aria-modal': 'true' });
      function close(ok) { ov.remove(); document.removeEventListener('keydown', esc); if (!done) { done = true; resolve(!!ok); if (ok && opts.onDone) opts.onDone(session()); } }
      function esc(e) { if (e.key === 'Escape') close(false); }
      ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(false); });
      document.addEventListener('keydown', esc);
      box = el('div', { class: 'ars-dialog' }, el('button', { type: 'button', class: 'ars-x', 'aria-label': L('Tutup', 'Close'), text: '×', onclick: function () { close(false); } }), el('div', { html: logoHtml() }));
      body = el('div'); box.appendChild(body); ov.appendChild(box); document.body.appendChild(ov);
      function msg(kind, text) { var m = body.querySelector('[data-msg]'); if (m) { m.className = kind === 'ok' ? 'ars-ok' : 'ars-err'; m.textContent = text; m.hidden = !text; } }
      function busy(b, on) { if (b) { b.disabled = on; if (on) { b.dataset.t = b.textContent; b.textContent = L('Memproses', 'Working'); } else if (b.dataset.t) b.textContent = b.dataset.t; } }
      function finish() { close(true); }
      function field(label, attrs) { return [el('label', { class: 'ars-label', text: label, for: attrs.id }), el('input', Object.assign({ class: 'ars-input' }, attrs))]; }
      function privacy() { return el('div', { class: 'ars-priv', html: icon('shield') + '<span>' + L('ARsitu tidak mengakses data penelitian Anda. Server hanya menyimpan akun, langganan, dan riwayat aktivitas.', 'ARsitu never accesses your research data. The server keeps only your account, subscription and activity history.') + ' <a href="' + BASE + 'privasi.html" target="_blank" rel="noopener">' + L('Kebijakan privasi', 'Privacy policy') + '</a></span>' }); }
      function draw() {
        body.innerHTML = '';
        if (step === 'verify' || step === 'reset') {
          var isV = step === 'verify';
          body.appendChild(el('h2', { text: isV ? L('Verifikasi email', 'Verify your email') : L('Atur ulang kata sandi', 'Reset your password') }));
          body.appendChild(el('p', { class: 'ars-help', text: L('Kami mengirim kode 6 angka ke ', 'We sent a 6-digit code to ') + email + L('. Periksa juga folder Spam.', '. Check your Spam folder too.') }));
          var f = el('form', { novalidate: true });
          f.appendChild(el('label', { class: 'ars-label', text: L('Kode', 'Code'), for: 'arsCode' }));
          f.appendChild(el('input', { id: 'arsCode', class: 'ars-input ars-code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', required: true }));
          if (!isV) f.appendChild(el('div', null, field(L('Kata sandi baru', 'New password'), { id: 'arsNew', type: 'password', autocomplete: 'new-password', minlength: '8', required: true })));
          f.appendChild(el('div', { 'data-msg': '', hidden: true }));
          var sb = el('button', { type: 'submit', class: 'ars-btn block', style: 'margin-top:14px', text: isV ? L('Verifikasi & masuk', 'Verify & sign in') : L('Simpan & masuk', 'Save & sign in') });
          f.appendChild(sb);
          f.addEventListener('submit', function (e) {
            e.preventDefault(); var code = f.querySelector('#arsCode').value.trim(); busy(sb, true);
            (isV ? A.registerVerify(email, code) : A.reset(email, code, f.querySelector('#arsNew').value)).then(finish, function (er) { busy(sb, false); msg('err', errText(er)); });
          });
          body.appendChild(f);
          body.appendChild(el('p', { class: 'ars-help', style: 'margin-top:12px' }, el('button', { type: 'button', class: 'ars-link', text: L('Kembali', 'Back'), onclick: function () { step = 'main'; draw(); } })));
          setTimeout(function () { var c = body.querySelector('#arsCode'); if (c) c.focus(); }, 30);
          return;
        }
        if (step === 'forgot') {
          body.appendChild(el('h2', { text: L('Lupa kata sandi', 'Forgot password') }));
          body.appendChild(el('p', { class: 'ars-help', text: L('Masukkan email akun Anda. Kami akan mengirim kode untuk membuat kata sandi baru.', 'Enter your account email. We will send a code to set a new password.') }));
          var ff = el('form', { novalidate: true }, field('Email', { id: 'arsFEmail', type: 'email', autocomplete: 'email', value: email, required: true }), el('div', { 'data-msg': '', hidden: true }));
          var fb = el('button', { type: 'submit', class: 'ars-btn block', style: 'margin-top:14px', text: L('Kirim kode', 'Send code') }); ff.appendChild(fb);
          ff.addEventListener('submit', function (e) { e.preventDefault(); email = ff.querySelector('#arsFEmail').value.trim().toLowerCase(); busy(fb, true); A.forgot(email).then(function () { step = 'reset'; draw(); }, function (er) { busy(fb, false); msg('err', errText(er)); }); });
          body.appendChild(ff);
          body.appendChild(el('p', { class: 'ars-help', style: 'margin-top:12px' }, el('button', { type: 'button', class: 'ars-link', text: L('Kembali', 'Back'), onclick: function () { step = 'main'; draw(); } })));
          return;
        }
        body.appendChild(el('h2', { text: tab === 'login' ? L('Masuk ke ARsitu', 'Sign in to ARsitu') : L('Buat akun ARsitu', 'Create your ARsitu account') }));
        body.appendChild(el('p', { class: 'ars-help', text: opts.why || L('Satu akun untuk ARsitu Collect, Stats, dan Q.', 'One account for ARsitu Collect, Stats and Q.') }));
        if (A.googleAvailable()) {
          var gb = el('button', { type: 'button', class: 'ars-btn google block', style: 'margin-top:14px', html: icon('google') + '<span>' + L('Lanjutkan dengan Google', 'Continue with Google') + '</span>' });
          gb.addEventListener('click', function () { busy(gb, true); loginGoogle().then(finish, function (er) { busy(gb, false); gb.innerHTML = icon('google') + '<span>' + L('Lanjutkan dengan Google', 'Continue with Google') + '</span>'; if (!/POPUP_CLOSED/.test(er.message)) msg('err', errText(er)); }); });
          body.appendChild(gb);
          body.appendChild(el('p', { class: 'ars-help', style: 'margin:6px 0 0', text: L('Disarankan: data Stats & Q dapat tersimpan di Google Drive Anda.', 'Recommended: Stats & Q data can be saved to your Google Drive.') }));
          body.appendChild(el('div', { class: 'ars-sep', text: L('atau dengan email', 'or with email') }));
        }
        var tabs = el('div', { class: 'ars-tabs', role: 'tablist' },
          el('button', { type: 'button', class: tab === 'login' ? 'on' : '', text: L('Masuk', 'Sign in'), onclick: function () { tab = 'login'; draw(); } }),
          el('button', { type: 'button', class: tab === 'register' ? 'on' : '', text: L('Daftar', 'Register'), onclick: function () { tab = 'register'; draw(); } }));
        body.appendChild(tabs);
        var form = el('form', { novalidate: true });
        if (tab === 'register') form.appendChild(el('div', null, field(L('Nama lengkap', 'Full name'), { id: 'arsName', type: 'text', autocomplete: 'name', required: true })));
        form.appendChild(el('div', null, field('Email', { id: 'arsEmail', type: 'email', autocomplete: 'email', value: email, required: true })));
        form.appendChild(el('div', null, field(L('Kata sandi', 'Password'), { id: 'arsPw', type: 'password', autocomplete: tab === 'login' ? 'current-password' : 'new-password', minlength: '8', required: true })));
        if (tab === 'register') form.appendChild(el('p', { class: 'ars-help', style: 'margin:6px 0 0', text: L('Minimal 8 karakter, berisi huruf dan angka.', 'At least 8 characters with letters and numbers.') }));
        form.appendChild(el('div', { 'data-msg': '', hidden: true }));
        var sbtn = el('button', { type: 'submit', class: 'ars-btn block', style: 'margin-top:14px', text: tab === 'login' ? L('Masuk', 'Sign in') : L('Daftar & kirim kode verifikasi', 'Register & send verification code') });
        form.appendChild(sbtn);
        form.addEventListener('submit', function (e) {
          e.preventDefault();
          email = form.querySelector('#arsEmail').value.trim().toLowerCase();
          var pw = form.querySelector('#arsPw').value;
          busy(sbtn, true);
          if (tab === 'login') A.loginPassword(email, pw).then(finish, function (er) { busy(sbtn, false); msg('err', errText(er)); });
          else A.register(email, pw, form.querySelector('#arsName').value.trim()).then(function (j) { if (j.verify) { step = 'verify'; draw(); } else finish(); }, function (er) { busy(sbtn, false); msg('err', errText(er)); });
        });
        body.appendChild(form);
        if (tab === 'login') body.appendChild(el('p', { class: 'ars-help', style: 'margin-top:10px;text-align:center' }, el('button', { type: 'button', class: 'ars-link', text: L('Lupa kata sandi?', 'Forgot password?'), onclick: function () { var x = form.querySelector('#arsEmail'); email = x ? x.value.trim() : email; step = 'forgot'; draw(); } })));
        body.appendChild(privacy());
        if (!A.enabled()) msg('err', errText(new Error('NO_SERVER')));
      }
      draw();
    });
  }

  root.ARSITU = A;
  document.documentElement.lang = lang();
})(typeof window !== 'undefined' ? window : this);
