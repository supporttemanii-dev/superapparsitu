/* ARsitu portal: language, pricing, account header and the member area */
(function () {
  'use strict';
  var A = window.ARSITU, L = A.L;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(msg, kind) { $$('.toast').forEach(function (t) { t.remove(); }); var t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3800); }

  // ------------------------------------------------------------------ static texts (Indonesian in the HTML, English here)
  var EN = {
    'skip': 'Skip to content', 'nav.mod': 'Modules', 'nav.how': 'How it works', 'nav.price': 'Pricing', 'nav.priv': 'Privacy', 'nav.faq': 'FAQ', 'nav.tut': 'Tutorial', 'foot.tut': 'Video tutorial',
    'tut.kicker': 'Video tutorial', 'tut.title': 'Learn each module',
    'tut.note': 'This video is in Indonesian. Turn on YouTube auto-translated captions (CC icon, then Settings, Subtitles, Auto-translate, English).', 'tut.yt': 'Watch on YouTube',
    'hero.eyebrow': 'In situ · research from the field', 'hero.title': 'From the field to findings, <em>in one place</em>.',
    'hero.lead': 'ARsitu brings together a form builder for field data collection, monitoring dashboards and project management, and quantitative and qualitative data analysis. One account, and your data stays yours.',
    'hero.cta1': 'Start free', 'hero.cta2': 'See plans', 'trust.1': 'Data stays in your Drive', 'trust.2': 'Installable on every device', 'trust.3': 'Offline data entry',
    'mini.c': 'Forms · dashboards · Kanban · team', 'mini.s': 'Statistical tests · regression · maps · reports', 'mini.q': 'Coding · queries · matrices · transcription', 'mini.m': 'Screening · extraction · risk of bias · meta-analysis',
    'flow.1': 'Design forms', 'flow.2': 'Collect', 'flow.3': 'Monitor', 'flow.4': 'Analyse',
    'mod.kicker': 'Four modules, one account', 'mod.title': 'Every stage of research, connected', 'mod.sub': 'Use one module or all of them. Data from Collect forms opens straight in Stats for analysis.',
    'mod.c.like': 'Data collection & project management', 'mod.c.1': 'Form builder: 20+ question types, skip logic, calculations, validation', 'mod.c.2': 'GPS, photos, signatures; offline data entry for enumerators',
    'mod.c.3': 'Interactive dashboards: charts per question, maps, progress per enumerator', 'mod.c.4': 'Kanban task board, members & roles per project', 'mod.c.5': 'Public links & QR codes, CSV/Excel export',
    'mod.s.like': 'Quantitative data analysis', 'mod.s.1': 'Descriptives, t-tests, ANOVA, chi-square, non-parametric tests', 'mod.s.2': 'Linear, logistic, Poisson regression; Kaplan-Meier & Cox',
    'mod.s.3': 'Diagnostic tests, ROC, OR/RR, epidemiology & health economics', 'mod.s.4': 'Indonesian maps, publication-ready charts, Word reports', 'mod.s.5': 'Reproducible R script export',
    'mod.q.like': 'Qualitative data analysis', 'mod.q.1': 'Coding of text, audio & video; memos and cases', 'mod.q.2': 'Queries, matrices, word frequencies, co-occurrence', 'mod.q.3': 'Inter-coder reliability (kappa)',
    'mod.q.4': 'Visualisations, COREQ reports, REFI-QDA export', 'mod.q.5': 'Transcription & AI help with your own key',
    'mod.m.like': 'Systematic review & meta-analysis', 'mod.m.1': 'Import RIS, BibTeX, PubMed, CSV; search PubMed & Europe PMC; deduplication', 'mod.m.2': 'Blind two-reviewer screening, conflict resolution, exclusion reasons, PRISMA 2020',
    'mod.m.3': 'Extraction forms, RoB 2, ROBINS-I, QUADAS-2, NOS, JBI', 'mod.m.4': 'FE/RE meta-analysis, subgroups, meta-regression, publication bias, DTA & network', 'mod.m.5': 'GRADE tables, PRISMA checklist, Word report & R script', 'mod.open': 'Open module',
    'how.kicker': 'How it works', 'how.title': 'Get started in minutes', 'how.1t': 'Create an account', 'how.1d': 'Sign in with Google or email. One account works for every module.',
    'how.2t': 'Connect your Drive', 'how.2d': 'Collect projects use a spreadsheet in your own Google Drive to hold the data.', 'how.3t': 'Collect & monitor', 'how.3d': 'Invite enumerators, share forms, follow progress on dashboards and task boards.',
    'how.4t': 'Analyse', 'how.4d': 'Open the data in ARsitu Stats or ARsitu Q, then download your report.',
    'priv.title': 'ARsitu never accesses your research data', 'priv.lead': 'Your data stays in your own Google Drive or browser. The ARsitu server keeps only account and activity data.',
    'priv.1': 'Collect: forms, responses, photos and tasks live in the project owner\'s Drive spreadsheet and folder.', 'priv.2': 'Stats & Q: datasets and projects live in your Google Drive (drive.file permission) or in your browser.',
    'priv.3': 'ARsitu server: email, name, subscriptions, transactions, project membership and activity history.', 'priv.more': 'Read the privacy policy',
    'price.kicker': 'Pricing', 'price.title': 'Subscribe per module, as a bundle, or all-in', 'price.sub': 'Start free. Upgrade any time; new time is added to what is left of your subscription.',
    'price.single': 'Per module', 'price.duo': '2-module bundle', 'price.all': 'All-in', 'price.m1': '1 month', 'price.m3': '3 months', 'price.m6': '6 months', 'price.m12': '12 months',
    'free.title': 'Collect Free plan', 'free.c': '1 project, 1 form, up to 50 enumerators.', 'free.s.t': 'Stats Free plan', 'free.s': 'Every test & map for datasets up to 30 rows and all sample data.',
    'free.q.t': 'Q Free plan', 'free.q': '1 project, 3 sources, 10,000 words, 10 minutes of media.', 'free.m.t': 'Meta Free plan', 'free.m': '1 team review (300 references, 2 members) and 1 local review on your device.',
    'price.note': 'Prices in Indonesian Rupiah. Payments are processed by Mayar.id (QRIS, bank transfer, e-wallet, card). Subscriptions start automatically after payment.',
    'faq.title': 'Frequently asked questions', 'faq.1q': 'Does one account work for every module?', 'faq.1a': 'Yes. Sign in once, then open Collect, Stats or Q without signing in again. Each module\'s subscription is recorded on the same account.',
    'faq.2q': 'Where is Collect form data stored?', 'faq.2a': 'In the project owner\'s Google Drive spreadsheet and folder, through a Data Connector you set up once per project (about 3 minutes). ARsitu never receives the responses.',
    'faq.3q': 'Do enumerators need a Google account?', 'faq.3a': 'No. Enumerators can register with an email and password. The project owner adds their email as a member.',
    'faq.4q': 'Can forms be filled in without internet?', 'faq.4a': 'Yes. Open the form once while online; answers are kept on the device and sent automatically when the connection returns.',
    'faq.5q': 'What happens when a subscription ends?', 'faq.5a': 'Your data stays safe in your Drive. The account returns to the free plan; you can renew any time.',
    'faq.7q': 'How does Invite Friends work?', 'faq.7a': 'Open the Member Area, Invite Friends tab, and share your link. Friends who sign up through it are linked to you. For 12 months, each of their purchases earns you either a 5% cash bonus (withdraw from Rp100,000, transferred by hand by the admin) or extra subscription time, as you choose.',
    'ref.band': '<b>Invite Friends.</b> Share your invite link. For 12 months, every purchase by a friend earns you a 5% cash bonus or extra subscription time, your choice.', 'ref.cta': 'Get your invite link', 'foot.ref': 'Invite Friends',
    'faq.6q': 'How do I pay?', 'faq.6a': 'Choose a plan, then pay on the Mayar.id page with your ARsitu account email. The module turns on automatically after payment. Press "Check status" in the Member Area if it does not show yet.',
    'foot.about': 'An integrated research application for health and social research: field forms, dashboards, and quantitative and qualitative analysis.',
    'foot.mod': 'Modules', 'foot.acc': 'Account', 'foot.member': 'Member Area', 'foot.legal': 'Legal', 'foot.priv': 'Privacy policy', 'foot.terms': 'Terms of use', 'foot.lic': 'License', 'foot.tag': 'AR + in situ: research straight from the field.', 'foot.cite': 'How to cite:'
  };
  var ID = {};
  $$('[data-i]').forEach(function (n) { ID[n.dataset.i] = n.hasAttribute('data-html') ? n.innerHTML : n.textContent; });
  function applyLang() {
    var en = A.lang() === 'en';
    $$('[data-i]').forEach(function (n) { var k = n.dataset.i, v = en ? (EN[k] || ID[k]) : ID[k]; if (v === undefined) return; if (n.hasAttribute('data-html')) n.innerHTML = v; else n.textContent = v; });
    $$('.lang button').forEach(function (b) { b.classList.toggle('on', b.dataset.lang === A.lang()); b.setAttribute('aria-pressed', b.dataset.lang === A.lang()); });
    document.title = en ? 'ARsitu: Integrated research app (Collect, Stats, Q, Meta)' : 'ARsitu: Aplikasi riset terpadu (Collect, Stats, Q, Meta)';
    renderAcct(); renderPlans(); if (!$('#member').hidden) renderMember();
    if (typeof renderTutorial === 'function') renderTutorial();
  }
  $$('.lang button').forEach(function (b) { b.addEventListener('click', function () { A.setLang(b.dataset.lang); applyLang(); }); });

  // header
  window.addEventListener('scroll', function () { $('#top').classList.toggle('scrolled', window.scrollY > 8); }, { passive: true });
  $('#menuToggle').addEventListener('click', function () { var n = $('#nav'); n.classList.toggle('open'); this.setAttribute('aria-expanded', n.classList.contains('open')); });
  $$('#nav a').forEach(function (a) { a.addEventListener('click', function () { $('#nav').classList.remove('open'); if (location.hash.indexOf('#/') === 0) { history.replaceState(null, '', a.getAttribute('href')); route(); } }); });
  $('#switchHost').appendChild(A.moduleMenu('home'));
  $('#year').textContent = new Date().getFullYear();
  // Video tutorials, one per module (config.tutorial; defaults in arsitu.js): module tabs above one player.
  // Click to play: YouTube (youtube-nocookie) is loaded only after the play button is pressed.
  var tutMod = '', tutShown = '';
  function renderTutorial() {
    var box = $('#tutorial'), pl = $('#tutPlayer'), list = A.tutorials ? A.tutorials() : [];
    $$('[data-tut]').forEach(function (a) { a.hidden = !list.length; });
    if (!box || !pl) return; box.hidden = !list.length; if (!list.length) return;
    if (!list.some(function (t) { return t.mod === tutMod; })) tutMod = list[0].mod;
    var t = A.tutorial(tutMod);
    $('#tutTabs').innerHTML = list.map(function (x) { return '<button type="button" role="tab" aria-selected="' + (x.mod === tutMod) + '" data-m="' + x.mod + '" class="' + (x.mod === tutMod ? 'on' : '') + '"><span class="ars-dot ' + x.mod + '">' + A.modules[x.mod].short + '</span>' + x.name.replace('ARsitu ', '') + '</button>'; }).join('');
    $$('#tutTabs button').forEach(function (b) { b.onclick = function () { tutMod = b.dataset.m; renderTutorial(); }; });
    $('#tutName').textContent = t.name;
    $('#tutSub').textContent = t.text;
    $('#tutNote').hidden = !t.translated;
    $('#tutYt').href = t.url;
    var key = t.mod + ':' + t.id;
    if (key === tutShown && pl.firstChild) return;
    tutShown = key;
    A.tutorialPlayer(t, pl, false);
  }
  renderTutorial();
  if (location.hash === '#tutorial') setTimeout(function () { var t = $('#tutorial'); if (t && !t.hidden) t.scrollIntoView(); }, 50);
  (function () { // DOI Zenodo dari config.js (doi); baris sitasi tampil hanya bila DOI diisi
    var C = window.ARSITU_CONFIG || {}, doi = C.doi || '', el = $('#footCite'), a = $('#footDoi');
    if (!doi || !el || !a) return;
    a.href = 'https://doi.org/' + doi; a.textContent = 'https://doi.org/' + doi; el.hidden = false;
  })();

  function renderAcct() {
    var host = $('#acct'); host.innerHTML = '';
    var s = A.session();
    if (s) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'acct-btn'; b.title = L('Area Member', 'Member Area');
      b.appendChild(A.avatar(s, 28)); var e = document.createElement('span'); e.className = 'e'; e.textContent = s.name || s.email; b.appendChild(e);
      b.addEventListener('click', function () { location.hash = '#/akun'; });
      host.appendChild(b);
    } else {
      var m = document.createElement('button'); m.type = 'button'; m.className = 'ars-btn'; m.textContent = L('Masuk', 'Sign in');
      m.addEventListener('click', function () { A.loginDialog().then(function (ok) { if (ok) { toast(L('Berhasil masuk.', 'Signed in.'), 'ok'); location.hash = '#/akun'; } }); });
      host.appendChild(m);
    }
  }
  $$('[data-act="start"]').forEach(function (b) { b.addEventListener('click', function () { if (A.signedIn()) location.href = 'collect/'; else A.loginDialog({ tab: 'register' }).then(function (ok) { if (ok) location.hash = '#/akun'; }); }); });

  // ------------------------------------------------------------------ plans (server sheet "paket", with built-in defaults)
  function defaultPlans() {
    var T = [1, 3, 6, 12], out = [];
    var single = { 1: [30000, 0], 3: [79000, 90000], 6: [149000, 180000], 12: [249000, 360000] };
    var duo = { 1: [50000, 60000], 3: [135000, 180000], 6: [249000, 360000], 12: [419000, 720000] };
    var all = { 1: [70000, 90000], 3: [189000, 270000], 6: [349000, 540000], 12: [579000, 1080000] };
    function add(code, mods, nid, nen, p) { T.forEach(function (m) { out.push({ code: code + m, modules: mods, months: m, price: p[m][0], was: p[m][1], link: '', best: m === 6, name: { id: nid + ' ' + m + ' bulan', en: nen + ' ' + m + (m > 1 ? ' months' : ' month') } }); }); }
    add('collect', ['collect'], 'ARsitu Collect', 'ARsitu Collect', single); add('stats', ['stats'], 'ARsitu Stats', 'ARsitu Stats', single); add('q', ['q'], 'ARsitu Q', 'ARsitu Q', single);
    add('cs', ['collect', 'stats'], 'ARsitu Bundling Collect + Stats', 'ARsitu Bundle Collect + Stats', duo); add('cq', ['collect', 'q'], 'ARsitu Bundling Collect + Q', 'ARsitu Bundle Collect + Q', duo);
    add('sq', ['stats', 'q'], 'ARsitu Bundling Stats + Q', 'ARsitu Bundle Stats + Q', duo);
    add('meta', ['meta'], 'ARsitu Meta', 'ARsitu Meta', single); add('sm', ['stats', 'meta'], 'ARsitu Bundling Stats + Meta', 'ARsitu Bundle Stats + Meta', duo);
    add('all', ['collect', 'stats', 'q', 'meta'], 'ARsitu All-in', 'ARsitu All-in', all);
    return out;
  }
  var PLANS = defaultPlans(), kind = 'single', months = 6;
  if (A.enabled()) A.plans().then(function (j) { if (j.plans && j.plans.length) { PLANS = j.plans; renderPlans(); if (!$('#member').hidden) renderMember(); } }).catch(function () {});
  function planKind(p) { return p.modules.length >= 3 ? 'all' : p.modules.length === 2 ? 'duo' : 'single'; }
  var FEAT = {
    collect: [['Proyek, formulir & anggota lebih banyak', 'More projects, forms & members'], ['Dasbor, peta & ekspor lengkap', 'Full dashboards, maps & export'], ['Papan Kanban & tugas tim', 'Kanban & team tasks']],
    stats: [['Semua analisis tanpa batas baris', 'Every analysis without a row limit'], ['Laporan Word & skrip R', 'Word reports & R scripts'], ['Peta & grafik siap publikasi', 'Publication-ready maps & charts']],
    q: [['Proyek, sumber & kata tanpa batas', 'Unlimited projects, sources & words'], ['Media & transkripsi tanpa batas', 'Unlimited media & transcription'], ['Laporan COREQ & REFI-QDA', 'COREQ reports & REFI-QDA']],
    meta: [['Review tim & referensi lebih banyak', 'More team reviews & references'], ['Meta-analisis lengkap, DTA & network', 'Full meta-analysis, DTA & network'], ['Laporan Word, GRADE & skrip R', 'Word report, GRADE & R script']]
  };
  function priceCard(p) {
    var en = A.lang() === 'en', per = Math.round(p.price / p.months), save = p.was > p.price ? Math.round((1 - p.price / p.was) * 100) : 0;
    var title = p.modules.length >= 3 ? 'All-in' : p.modules.map(function (m) { return A.modules[m].name.replace('ARsitu ', ''); }).join(' + ');
    var c = document.createElement('div'); c.className = 'plan' + (kind === 'all' || (p.best && kind !== 'single' && false) ? ' best' : '');
    var feats = []; p.modules.forEach(function (m) { if (FEAT[m]) feats = feats.concat(FEAT[m].slice(0, p.modules.length > 3 ? 1 : p.modules.length > 1 ? 2 : 3)); });
    c.innerHTML = (kind === 'all' ? '<span class="tag">' + L('Paling hemat', 'Best value') + '</span>' : '') +
      '<div class="mods-mini">' + p.modules.map(function (m) { return '<span class="ars-dot ' + m + '">' + A.modules[m].short + '</span>'; }).join('') + '</div>' +
      '<h3>' + esc(kind === 'single' ? A.modules[p.modules[0]].name : 'ARsitu ' + title) + '</h3>' +
      '<div><span class="price">' + A.rupiah(p.price) + ' <small>/ ' + p.months + ' ' + L('bulan', p.months > 1 ? 'months' : 'month') + '</small></span></div>' +
      '<div class="per">' + (p.months > 1 ? '≈ ' + A.rupiah(per) + L(' per bulan', ' per month') : L('Tagihan sekali, tanpa perpanjangan otomatis', 'One-off payment, no auto-renewal')) + '</div>' +
      (p.was > p.price ? '<div><span class="was">' + A.rupiah(p.was) + '</span> <span class="save">' + L('hemat ', 'save ') + save + '%</span></div>' : '') +
      '<ul>' + feats.map(function (f) { return '<li>' + esc(en ? f[1] : f[0]) + '</li>'; }).join('') + '</ul>';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'ars-btn' + (kind === 'all' ? ' gold' : ''); b.textContent = L('Pilih paket', 'Choose plan');
    b.addEventListener('click', function () { buy(p); });
    c.appendChild(b);
    return c;
  }
  function renderPlans() {
    var host = $('#plans'); if (!host) return; host.innerHTML = '';
    PLANS.filter(function (p) { return planKind(p) === kind && p.months === months; }).forEach(function (p) { host.appendChild(priceCard(p)); });
    if (!host.children.length) host.innerHTML = '<p class="muted">' + L('Paket ini belum tersedia.', 'This plan is not available yet.') + '</p>';
  }
  $$('#kindSeg button').forEach(function (b) { b.addEventListener('click', function () { kind = b.dataset.kind; $$('#kindSeg button').forEach(function (x) { x.classList.toggle('on', x === b); }); renderPlans(); }); });
  $$('#monthSeg button').forEach(function (b) { b.addEventListener('click', function () { months = Number(b.dataset.m); $$('#monthSeg button').forEach(function (x) { x.classList.toggle('on', x === b); }); renderPlans(); }); });

  function buy(p) {
    var go = function () {
      var url = A.payUrl(p);
      if (!url) { toast(L('Tautan pembayaran paket ini belum diatur oleh admin.', 'The payment link for this plan is not set up yet.'), 'err'); return; }
      A.log('upgrade_click', p.code, 'billing');
      window.open(url, '_blank', 'noopener');
      toast(L('Halaman pembayaran Mayar dibuka. Pakai email ', 'Mayar payment page opened. Pay with ') + A.email() + L('. Setelah membayar, tekan "Periksa status".', '. After paying, press "Check status".'), 'ok');
      if (location.hash !== '#/akun') location.hash = '#/akun';
    };
    if (A.signedIn()) go(); else A.loginDialog({ why: L('Masuk dulu agar pembayaran tercatat di akun Anda.', 'Sign in first so the payment is linked to your account.') }).then(function (ok) { if (ok) go(); });
  }

  // ------------------------------------------------------------------ member area (#/akun)
  var mtab = 'subs', hist = null;
  function route() {
    var h = location.hash;
    var member = h.indexOf('#/akun') === 0;
    $('#landing').hidden = member; $('#member').hidden = !member;
    if (member) {
      if (!A.signedIn()) { $('#member').innerHTML = '<div class="wrap"><div class="card"><h3>' + L('Area Member', 'Member Area') + '</h3><p class="muted">' + L('Masuk untuk melihat langganan, pembayaran, dan riwayat Anda.', 'Sign in to see your subscriptions, payments and history.') + '</p><button class="ars-btn" id="mLogin">' + L('Masuk', 'Sign in') + '</button></div></div>'; $('#mLogin').onclick = function () { A.loginDialog().then(function (ok) { if (ok) { renderAcct(); route(); } }); }; return; }
      var t = h.split('/')[2]; if (t) mtab = t;
      renderMember(); window.scrollTo(0, 0);
      A.refresh().then(function () { renderAcct(); if (!$('#member').hidden) renderMember(); }).catch(function (e) { if (/SESSION|AUTH/.test(e.message)) { toast(A.errText(e), 'err'); renderAcct(); route(); } });
    } else if (h === '#/' || h === '') { window.scrollTo(0, 0); }
  }
  window.addEventListener('hashchange', route);
  A.on('session', function () { renderAcct(); });

  function renderMember() {
    var s = A.session(); if (!s) return;
    var host = $('#member');
    var tabs = [['subs', L('Langganan', 'Subscriptions')], ['ajak', L('Ajak Teman', 'Invite Friends')], ['pay', L('Pembayaran', 'Payments')], ['act', L('Aktivitas', 'Activity')], ['profile', L('Profil & keamanan', 'Profile & security')]];
    if (s.admin) tabs.push(['admin', 'Admin']);
    if (mtab === 'admin' && !s.admin) mtab = 'subs';
    host.innerHTML = '<div class="wrap"><div class="member-head" id="mHead"></div><div class="mtabs" role="tablist">' +
      tabs.map(function (t) { return '<button type="button" role="tab" data-t="' + t[0] + '" class="' + (mtab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div><div id="mBody"></div></div>';
    var head = $('#mHead'); head.appendChild(A.avatar(s, 56));
    var hd = document.createElement('div'); hd.innerHTML = '<h1>' + esc(s.name || s.email) + '</h1><div class="muted small">' + esc(s.email) + ' · ' + methodText(s) + (s.admin ? ' · <span class="badge gold">admin</span>' : '') + '</div>'; head.appendChild(hd);
    var sp = document.createElement('span'); sp.style.flex = '1'; head.appendChild(sp);
    var lo = document.createElement('button'); lo.className = 'ars-btn line'; lo.textContent = L('Keluar', 'Sign out'); lo.onclick = function () { A.logout(); toast(L('Anda telah keluar.', 'Signed out.')); location.hash = '#/'; renderAcct(); route(); }; head.appendChild(lo);
    $$('.mtabs button', host).forEach(function (b) { b.onclick = function () { mtab = b.dataset.t; history.replaceState(null, '', '#/akun/' + mtab); renderMember(); }; });
    var body = $('#mBody');
    if (mtab === 'subs') subsTab(body, s);
    else if (mtab === 'ajak') ajakTab(body, s);
    else if (mtab === 'admin') adminTab(body, s);
    else if (mtab === 'pay') histTab(body, 'pay');
    else if (mtab === 'act') histTab(body, 'act');
    else profileTab(body, s);
  }
  function methodText(s) { var m = s.method || ''; var g = /google/.test(m), p = /sandi/.test(m) || s.hasPassword; return g && p ? 'Google + ' + L('kata sandi', 'password') : g ? 'Google' : L('Email + kata sandi', 'Email + password'); }
  function subsTab(body, s) {
    var html = '<div class="subs">';
    Object.keys(A.modules).forEach(function (k) {
      var m = A.modules[k], on = A.active(k), u = A.until(k);
      html += '<div class="sub"><div class="h"><span class="ars-dot ' + k + '">' + m.short + '</span><b>' + m.name + '</b></div>' +
        '<div>' + (on ? '<span class="badge on">Premium</span> <span class="muted small">' + L('aktif sampai ', 'active until ') + A.fmtDate(u) + ' (' + A.daysLeft(k) + L(' hari', ' days') + ')</span>' : '<span class="badge">' + L('Gratis', 'Free') + '</span>' + (u ? ' <span class="muted small">' + L('berakhir ', 'ended ') + A.fmtDate(u) + '</span>' : '')) + '</div>' +
        '<div class="muted small">' + esc(L(m.id, m.en)) + '</div>' +
        '<div class="actions"><a class="ars-btn" href="' + m.path + '">' + L('Buka', 'Open') + '</a><button type="button" class="ars-btn line" data-up="' + k + '">' + (on ? L('Perpanjang', 'Extend') : L('Upgrade', 'Upgrade')) + '</button></div></div>';
    });
    html += '</div><div class="card" style="margin-top:18px"><h3>' + L('Sudah membayar?', 'Already paid?') + '</h3><p class="muted small" style="margin-top:0">' +
      L('Langganan aktif otomatis beberapa detik setelah pembayaran Mayar berhasil. Pastikan email pembayaran sama dengan email akun ini: ', 'Subscriptions start a few seconds after a successful Mayar payment. Make sure the payment email matches this account: ') + '<b>' + esc(s.email) + '</b></p>' +
      '<button type="button" class="ars-btn" id="chk">' + L('Periksa status pembayaran', 'Check payment status') + '</button></div>' +
      '<div class="card"><h3>' + L('Pilih paket', 'Choose a plan') + '</h3><p class="muted small" style="margin-top:0">' + L('Tambahan masa aktif dihitung dari sisa langganan Anda.', 'Extra time is added to what is left of your subscription.') + '</p><a class="ars-btn line" href="#harga" id="toPrice">' + L('Lihat semua paket', 'See all plans') + '</a></div>';
    body.innerHTML = html;
    $$('[data-up]', body).forEach(function (b) { b.onclick = function () { kind = 'single'; months = 6; location.hash = '#harga'; setTimeout(function () { $$('#kindSeg button').forEach(function (x) { x.classList.toggle('on', x.dataset.kind === 'single'); }); renderPlans(); }, 0); }; });
    $('#toPrice').onclick = function () { location.hash = '#harga'; };
    $('#chk').onclick = function () { var b = this; b.disabled = true; A.refresh().then(function () { b.disabled = false; toast(L('Status diperbarui.', 'Status updated.'), 'ok'); renderMember(); }, function (e) { b.disabled = false; toast(A.errText(e), 'err'); }); };
  }
  function histTab(body, which) {
    body.innerHTML = '<div class="card"><p class="muted">' + L('Memuat', 'Loading') + '</p></div>';
    (hist ? Promise.resolve(hist) : A.history().then(function (j) { hist = j; setTimeout(function () { hist = null; }, 30000); return j; })).then(function (j) {
      if (which === 'pay') {
        var rows = j.payments || [];
        body.innerHTML = '<div class="card"><h3>' + L('Riwayat pembayaran', 'Payment history') + '</h3>' + (rows.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + L('Waktu', 'Time') + '</th><th>' + L('Produk', 'Product') + '</th><th>' + L('Jumlah', 'Amount') + '</th><th>Status</th><th>' + L('Aktif sampai', 'Active until') + '</th></tr></thead><tbody>' +
          rows.map(function (r) { return '<tr><td>' + A.fmtDate(r.time, true) + '</td><td>' + esc(r.product || r.plan) + '<div class="muted small">' + esc(r.id) + '</div></td><td>' + A.rupiah(r.amount) + '</td><td><span class="badge ' + (r.status === 'diterapkan' ? 'on' : 'gold') + '">' + esc(r.status === 'diterapkan' ? L('berhasil', 'applied') : r.status) + '</span></td><td>' + (r.until ? A.fmtDate(r.until) : '-') + '</td></tr>'; }).join('') +
          '</tbody></table></div>' : '<p class="muted">' + L('Belum ada pembayaran.', 'No payments yet.') + '</p>') + '<p class="muted small">' + L('Status "perlu dicek" berarti admin akan memeriksa transaksi Anda secara manual.', '"perlu dicek" means the admin will review the transaction by hand.') + '</p></div>';
      } else {
        var items = j.items || [], NAMES = { collect: 'Collect', stats: 'Stats', q: 'Q', portal: L('Portal', 'Portal'), billing: L('Pembayaran', 'Billing') };
        body.innerHTML = '<div class="card"><h3>' + L('Aktivitas terakhir', 'Recent activity') + '</h3>' + (items.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + L('Waktu', 'Time') + '</th><th>Modul</th><th>' + L('Jenis', 'Type') + '</th><th>' + L('Keterangan', 'Details') + '</th></tr></thead><tbody>' +
          items.map(function (r) { return '<tr><td>' + A.fmtDate(r.time, true) + '</td><td>' + esc(NAMES[r.app] || r.app || '-') + '</td><td>' + esc(r.type) + '</td><td class="muted">' + esc(r.detail) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="muted">' + L('Belum ada aktivitas.', 'No activity yet.') + '</p>') + '</div>';
      }
    }, function (e) { body.innerHTML = '<div class="card"><p class="notice">' + esc(A.errText(e)) + '</p></div>'; });
  }
  // ------------------------------------------------------------------ Ajak Teman (referral)
  var BANKS = ['BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'CIMB Niaga', 'Permata', 'Danamon', 'BTN', 'BPD Bali', 'Bank Jago', 'SeaBank', 'Lainnya'];
  var WALLETS = ['DANA', 'OVO', 'GoPay', 'ShopeePay', 'LinkAja'];
  var WD_STATUS = function (st) { return { menunggu: [L('menunggu', 'waiting'), 'gold'], ditransfer: [L('sudah ditransfer', 'transferred'), 'on'], ditolak: [L('ditolak', 'rejected'), ''], dibatalkan: [L('dibatalkan', 'cancelled'), ''] }[st] || [st, '']; };
  function kpi(label, value, sub) { return '<div class="kpi"><div class="muted small">' + label + '</div><b>' + value + '</b>' + (sub ? '<div class="muted small">' + sub + '</div>' : '') + '</div>'; }
  function ask(title, label, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var ov = document.createElement('div'); ov.className = 'ars-overlay';
      ov.innerHTML = '<div class="ars-dialog"><h2 style="margin-top:0">' + esc(title) + '</h2>' + (opts.text ? '<p class="ars-help">' + esc(opts.text) + '</p>' : '') +
        '<label class="ars-label" for="askIn">' + esc(label) + '</label><input class="ars-input" id="askIn" maxlength="200"><div class="ars-err" hidden id="askErr"></div>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px"><button type="button" class="ars-btn line" id="askNo">' + L('Batal', 'Cancel') + '</button><button type="button" class="ars-btn ' + (opts.danger ? 'gold' : '') + '" id="askOk">' + esc(opts.ok || 'OK') + '</button></div></div>';
      document.body.appendChild(ov);
      var inp = ov.querySelector('#askIn'); setTimeout(function () { inp.focus(); }, 30);
      function done(v) { ov.remove(); resolve(v); }
      ov.querySelector('#askNo').onclick = function () { done(null); };
      ov.addEventListener('mousedown', function (e) { if (e.target === ov) done(null); });
      function ok() { var v = inp.value.trim(); if (opts.required && !v) { var e = ov.querySelector('#askErr'); e.textContent = L('Wajib diisi.', 'Required.'); e.hidden = false; return; } done(v); }
      ov.querySelector('#askOk').onclick = ok;
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); if (e.key === 'Escape') done(null); });
    });
  }
  function copyText(t, okMsg) {
    var fallback = function () { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { /* ignore */ } ta.remove(); };
    (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).catch(fallback) : Promise.resolve(fallback())).then(function () { toast(okMsg || L('Disalin.', 'Copied.'), 'ok'); });
  }
  function ajakTab(body, s) {
    body.innerHTML = '<div class="card"><p class="muted">' + L('Memuat', 'Loading') + '</p></div>';
    A.referral().then(function (j) { drawAjak(body, s, j); }, function (e) { body.innerHTML = '<div class="card"><p class="notice">' + esc(A.errText(e)) + '</p></div>'; });
  }
  function drawAjak(body, s, j) {
    var R = j.rules || {}, link = A.referralLink(j.code), money = j.choice === 'uang', min = R.minWithdraw || 100000;
    var share = L('Saya pakai ARsitu untuk riset: formulir & data lapangan, statistik, analisis kualitatif, dan meta-analisis dalam satu aplikasi. Coba lewat link ini: ', 'I use ARsitu for research: forms & field data, statistics, qualitative analysis and meta-analysis in one app. Try it with this link: ') + link;
    var lastWd = (j.withdrawals || [])[0] || {};
    var html = (R.active === false ? '<p class="notice">' + L('Program Ajak Teman sedang tidak aktif. Transaksi baru tidak menghasilkan bonus.', 'Invite Friends is paused. New transactions do not earn rewards.') + '</p>' : '') +
      '<div class="card ref-hero"><div><span class="kicker">' + L('Ajak Teman', 'Invite Friends') + '</span><h3 style="margin:6px 0 6px">' + L('Bagikan ARsitu, dapatkan bonus dari setiap transaksi teman', 'Share ARsitu and earn from every friend\'s purchase') + '</h3>' +
      '<p class="muted small" style="margin:0 0 14px">' + L('Teman yang mendaftar lewat link Anda tercatat sebagai ajakan Anda. Selama ' + R.months + ' bulan sejak teman mendaftar, setiap transaksinya memberi Anda bonus sesuai pilihan di bawah.', 'Friends who sign up through your link are linked to you. For ' + R.months + ' months after they sign up, each of their purchases earns you the reward you choose below.') + '</p>' +
      '<div class="ref-link"><input class="ars-input" id="refLink" readonly value="' + esc(link) + '" aria-label="' + L('Link ajakan', 'Invite link') + '"><button type="button" class="ars-btn" id="refCopy">' + L('Salin link', 'Copy link') + '</button></div>' +
      '<div class="ref-share"><span class="muted small">' + L('Kode: ', 'Code: ') + '<b>' + esc(j.code) + '</b></span><a class="ars-btn line sm" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(share) + '">WhatsApp</a><a class="ars-btn line sm" target="_blank" rel="noopener" href="https://t.me/share/url?url=' + encodeURIComponent(link) + '&text=' + encodeURIComponent(share.replace(link, '')) + '">Telegram</a>' +
      (navigator.share ? '<button type="button" class="ars-btn line sm" id="refShare">' + L('Bagikan', 'Share') + '</button>' : '') + '<button type="button" class="ars-link" id="refCopyMsg">' + L('Salin pesan ajakan', 'Copy invite message') + '</button></div></div></div>' +
      '<div class="card"><h3>' + L('Pilih bentuk bonus', 'Choose your reward') + '</h3><p class="muted small" style="margin-top:0">' + L('Pilihan berlaku untuk transaksi teman berikutnya dan dapat diubah kapan saja.', 'Your choice applies to friends\' next purchases and can be changed any time.') + '</p>' +
      '<div class="ref-choice" role="radiogroup">' +
      '<label class="' + (!money ? 'on' : '') + '"><input type="radio" name="refC" value="masa"' + (!money ? ' checked' : '') + '><b>' + L('Tambahan masa aktif', 'Extra subscription time') + '</b><span>' + L(R.daysPercent + '% dari lama paket yang dibeli teman (minimal ' + R.daysMin + ' hari), untuk modul yang sama. Contoh: teman membeli 6 bulan, Anda mendapat ' + Math.max(R.daysMin, Math.round(180 * R.daysPercent / 100)) + ' hari.', R.daysPercent + '% of the plan length your friend buys (at least ' + R.daysMin + ' days), on the same modules. Example: a 6-month plan gives you ' + Math.max(R.daysMin, Math.round(180 * R.daysPercent / 100)) + ' days.') + '</span></label>' +
      '<label class="' + (money ? 'on' : '') + '"><input type="radio" name="refC" value="uang"' + (money ? ' checked' : '') + '><b>' + L('Bonus uang', 'Cash bonus') + '</b><span>' + L(R.percent + '% dari setiap transaksi teman masuk ke saldo Anda. Saldo dapat ditarik mulai ' + A.rupiah(min) + ' dan ditransfer manual oleh admin ke rekening bank atau e-wallet Anda.', R.percent + '% of every friend\'s purchase goes to your balance. Withdraw from ' + A.rupiah(min) + '; the admin transfers it by hand to your bank account or e-wallet.') + '</span></label></div></div>' +
      '<div class="kpis">' + kpi(L('Teman terdaftar', 'Friends signed up'), j.friends) + kpi(L('Transaksi teman', 'Friend purchases'), j.transactions) + kpi(L('Bonus masa aktif', 'Bonus time'), j.days + L(' hari', ' days')) +
      kpi(L('Saldo bonus uang', 'Cash balance'), A.rupiah(j.balance), L('total diperoleh ', 'earned in total ') + A.rupiah(j.earned)) + '</div>';
    // withdrawal
    html += '<div class="card"><h3>' + L('Tarik saldo', 'Withdraw') + '</h3>';
    if (j.pending) html += '<p class="muted small" style="margin-top:0">' + L('Permintaan penarikan Anda sedang diproses admin. Anda akan menerima email setelah dana ditransfer.', 'Your withdrawal is being processed. You will get an email once it is transferred.') + '</p>';
    else if (j.balance < min) {
      var pct = Math.min(100, Math.round(j.balance / min * 100));
      html += '<p class="muted small" style="margin-top:0">' + L('Penarikan dapat diajukan setelah saldo mencapai ', 'You can withdraw once your balance reaches ') + '<b>' + A.rupiah(min) + '</b>.' + (money ? '' : L(' Pilih "Bonus uang" agar transaksi teman berikutnya menambah saldo.', ' Choose "Cash bonus" so friends\' next purchases add to your balance.')) + '</p>' +
        '<div class="ref-bar" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><span style="width:' + pct + '%"></span></div><div class="muted small" style="margin-top:6px">' + A.rupiah(j.balance) + ' / ' + A.rupiah(min) + '</div>';
    } else {
      html += '<form id="wdF" novalidate><div class="form-row"><div><label class="ars-label">' + L('Jenis tujuan', 'Destination type') + '</label><select class="ars-input" id="wdM"><option value="bank">' + L('Rekening bank', 'Bank account') + '</option><option value="ewallet">E-wallet</option></select></div>' +
        '<div><label class="ars-label" id="wdPL">Bank</label><select class="ars-input" id="wdP"></select><input class="ars-input" id="wdPO" placeholder="' + L('Nama bank', 'Bank name') + '" style="margin-top:8px" hidden maxlength="40"></div>' +
        '<div><label class="ars-label" id="wdNL">' + L('Nomor rekening', 'Account number') + '</label><input class="ars-input" id="wdN" inputmode="numeric" autocomplete="off" maxlength="30"></div>' +
        '<div><label class="ars-label">' + L('Nama pemilik', 'Account holder') + '</label><input class="ars-input" id="wdH" maxlength="80" value="' + esc(lastWd.holder || s.name || '') + '"></div>' +
        '<div><label class="ars-label">' + L('Jumlah (Rp)', 'Amount (Rp)') + '</label><input class="ars-input" id="wdA" type="number" min="' + min + '" max="' + j.balance + '" step="1" value="' + j.balance + '"><div class="ars-help">' + L('Minimal ', 'Minimum ') + A.rupiah(min) + L(', maksimal ', ', at most ') + A.rupiah(j.balance) + '</div></div></div>' +
        '<p class="muted small">' + L('Pastikan nama pemilik sesuai dengan rekening atau akun e-wallet. Transfer dilakukan manual oleh admin, biasanya dalam 1 sampai 3 hari kerja.', 'Make sure the holder name matches the account. The admin transfers by hand, usually within 1 to 3 working days.') + '</p>' +
        '<button class="ars-btn" type="submit">' + L('Ajukan penarikan', 'Request withdrawal') + '</button></form>';
    }
    html += '</div>';
    var wds = j.withdrawals || [];
    if (wds.length) html += '<div class="card"><h3>' + L('Riwayat penarikan', 'Withdrawals') + '</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + L('Waktu', 'Time') + '</th><th>' + L('Jumlah', 'Amount') + '</th><th>' + L('Tujuan', 'Destination') + '</th><th>Status</th><th></th></tr></thead><tbody>' +
      wds.map(function (w) { var st = WD_STATUS(w.status); return '<tr><td>' + A.fmtDate(w.time, true) + '<div class="muted small">' + esc(w.id) + '</div></td><td>' + A.rupiah(w.amount) + '</td><td>' + esc(w.provider) + ' ' + esc(w.number) + '<div class="muted small">' + esc(w.holder) + '</div></td><td><span class="badge ' + st[1] + '">' + esc(st[0]) + '</span>' + (w.note ? '<div class="muted small">' + esc(w.note) + '</div>' : '') + '</td><td>' + (w.status === 'menunggu' ? '<button type="button" class="ars-link" data-cancel="' + esc(w.id) + '">' + L('Batalkan', 'Cancel') + '</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    var items = j.items || [];
    html += '<div class="card"><h3>' + L('Transaksi teman', 'Friend purchases') + '</h3>' + (items.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + L('Waktu', 'Time') + '</th><th>' + L('Teman', 'Friend') + '</th><th>' + L('Paket', 'Plan') + '</th><th>' + L('Transaksi', 'Purchase') + '</th><th>' + L('Bonus Anda', 'Your reward') + '</th></tr></thead><tbody>' +
      items.map(function (r) { return '<tr><td>' + A.fmtDate(r.time, true) + '</td><td>' + esc(r.friend) + '</td><td>' + esc(r.plan) + '</td><td>' + A.rupiah(r.amount) + '</td><td>' + (r.kind === 'uang' ? A.rupiah(r.commission) : r.days + L(' hari ', ' days ') + esc(String(r.modules).split('+').map(function (m) { return (A.modules[m] || {}).name || m; }).join(' + '))) + (r.status !== 'masuk' ? ' <span class="badge">' + esc(r.status) + '</span>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
      : '<p class="muted">' + L('Belum ada transaksi dari teman yang Anda ajak.', 'No purchases from your friends yet.') + '</p>') + '<p class="muted small">' + L('Ketentuan lengkap ada di ', 'Full terms are in the ') + '<a href="syarat.html#ajak">' + L('Syarat penggunaan', 'Terms of use') + '</a>.</p></div>';
    body.innerHTML = html;
    $('#refCopy').onclick = function () { copyText(link, L('Link disalin.', 'Link copied.')); };
    $('#refCopyMsg').onclick = function () { copyText(share, L('Pesan ajakan disalin.', 'Invite message copied.')); };
    $('#refLink').onclick = function () { this.select(); };
    var sh = $('#refShare'); if (sh) sh.onclick = function () { navigator.share({ title: 'ARsitu', text: share.replace(link, ''), url: link }).catch(function () {}); };
    $$('input[name=refC]', body).forEach(function (r) {
      r.onchange = function () {
        var v = r.value;
        A.post({ a: 'referralChoice', session: true, choice: v }).then(function () { j.choice = v; toast(v === 'uang' ? L('Bonus uang dipilih.', 'Cash bonus selected.') : L('Tambahan masa aktif dipilih.', 'Extra time selected.'), 'ok'); drawAjak(body, s, j); }, function (e) { toast(A.errText(e), 'err'); drawAjak(body, s, j); });
      };
    });
    $$('[data-cancel]', body).forEach(function (b) { b.onclick = function () { b.disabled = true; A.post({ a: 'withdrawCancel', session: true, id: b.dataset.cancel }).then(function () { toast(L('Penarikan dibatalkan.', 'Withdrawal cancelled.')); ajakTab(body, s); }, function (e) { b.disabled = false; toast(A.errText(e), 'err'); }); }; });
    var f = $('#wdF');
    if (f) {
      var fillP = function () {
        var bank = $('#wdM').value === 'bank', list = bank ? BANKS : WALLETS, cur = lastWd.provider || '';
        $('#wdP').innerHTML = list.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + x + '</option>'; }).join('');
        if (bank && cur && BANKS.indexOf(cur) < 0) { $('#wdP').value = 'Lainnya'; $('#wdPO').value = cur; }
        $('#wdPL').textContent = bank ? 'Bank' : 'E-wallet'; $('#wdNL').textContent = bank ? L('Nomor rekening', 'Account number') : L('Nomor HP terdaftar', 'Registered phone number');
        $('#wdPO').hidden = $('#wdP').value !== 'Lainnya';
      };
      if (lastWd.method === 'ewallet') $('#wdM').value = 'ewallet';
      if (lastWd.number) $('#wdN').value = lastWd.number;
      fillP(); $('#wdM').onchange = function () { lastWd = {}; fillP(); }; $('#wdP').onchange = function () { $('#wdPO').hidden = this.value !== 'Lainnya'; };
      f.onsubmit = function (e) {
        e.preventDefault();
        var prov = $('#wdP').value === 'Lainnya' ? $('#wdPO').value.trim() : $('#wdP').value, amt = Math.floor(Number($('#wdA').value) || 0), btn = f.querySelector('button[type=submit]');
        if (amt < min || amt > j.balance) return toast(L('Jumlah harus antara ', 'Amount must be between ') + A.rupiah(min) + L(' dan ', ' and ') + A.rupiah(j.balance) + '.', 'err');
        btn.disabled = true;
        A.post({ a: 'withdrawRequest', session: true, method: $('#wdM').value, provider: prov, number: $('#wdN').value, holder: $('#wdH').value.trim(), amount: amt }).then(function (r) {
          toast(L('Penarikan ', 'Withdrawal ') + A.rupiah(r.amount) + L(' diajukan. Admin akan mentransfer secara manual.', ' requested. The admin will transfer it by hand.'), 'ok'); ajakTab(body, s);
        }, function (er) { btn.disabled = false; toast(A.errText(er), 'err'); });
      };
    }
  }

  // ------------------------------------------------------------------ Admin: Ajak Teman & withdrawals (admin emails only)
  var adminFilter = 'menunggu';
  function adminTab(body, s) {
    body.innerHTML = '<div class="card"><p class="muted">' + L('Memuat', 'Loading') + '</p></div>';
    A.post({ a: 'adminReferral', session: true }).then(function (j) { drawAdmin(body, s, j); }, function (e) { body.innerHTML = '<div class="card"><p class="notice">' + esc(A.errText(e)) + '</p></div>'; });
  }
  function csv(rows) { return rows.map(function (r) { return r.map(function (v) { v = String(v === undefined || v === null ? '' : v); return /[",\n;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\n'); }
  function download(name, text) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function drawAdmin(body, s, j) {
    var T = j.totals || {}, wl = (j.withdrawals || []).filter(function (w) { return adminFilter === 'semua' || w.status === adminFilter; });
    var html = '<div class="kpis">' + kpi(L('Penarikan menunggu', 'Waiting withdrawals'), T.pendingCount, A.rupiah(T.pendingSum)) + kpi(L('Sudah ditransfer', 'Transferred'), A.rupiah(T.paid)) +
      kpi(L('Bonus uang tercatat', 'Cash rewards'), A.rupiah(T.money)) + kpi(L('Bonus masa aktif', 'Bonus time'), T.days + L(' hari', ' days'), T.trx + L(' transaksi teman', ' friend purchases')) + kpi(L('Pengajak / teman', 'Referrers / friends'), T.referrers + ' / ' + T.friends) + '</div>';
    html += '<div class="card"><div class="adm-head"><h3 style="margin:0">' + L('Penarikan saldo', 'Withdrawals') + '</h3><span style="flex:1"></span><div class="seg" id="admSeg">' +
      [['menunggu', L('Menunggu', 'Waiting')], ['ditransfer', L('Ditransfer', 'Transferred')], ['ditolak', L('Ditolak', 'Rejected')], ['semua', L('Semua', 'All')]].map(function (x) { return '<button type="button" data-f="' + x[0] + '" class="' + (adminFilter === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') +
      '</div><button type="button" class="ars-btn line sm" id="admCsv">CSV</button><button type="button" class="ars-btn line sm" id="admRe">' + L('Muat ulang', 'Reload') + '</button></div>' +
      '<p class="muted small">' + L('Transfer manual ke tujuan di bawah, lalu tekan "Sudah ditransfer" dan isi nomor referensi transfer bila ada. Pengguna menerima email otomatis. Menolak mengembalikan saldo ke pengguna.', 'Transfer by hand to the destination below, then press "Transferred" and add the transfer reference if any. The user gets an email. Rejecting returns the balance to the user.') + '</p>' +
      (wl.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + L('Waktu', 'Time') + '</th><th>' + L('Pengguna', 'User') + '</th><th>' + L('Jumlah', 'Amount') + '</th><th>' + L('Tujuan transfer', 'Transfer to') + '</th><th>Status</th><th></th></tr></thead><tbody>' +
        wl.map(function (w) {
          var st = WD_STATUS(w.status);
          return '<tr><td>' + A.fmtDate(w.time, true) + '<div class="muted small">' + esc(w.id) + '</div></td><td>' + esc(w.name || '-') + '<div class="muted small">' + esc(w.email) + '</div></td><td><b>' + A.rupiah(w.amount) + '</b></td>' +
            '<td>' + (w.method === 'bank' ? 'Bank ' : 'E-wallet ') + esc(w.provider) + '<div><b>' + esc(w.number) + '</b> <button type="button" class="ars-link small" data-copy="' + esc(w.number) + '">' + L('salin', 'copy') + '</button></div><div class="muted small">a.n. ' + esc(w.holder) + '</div></td>' +
            '<td><span class="badge ' + st[1] + '">' + esc(st[0]) + '</span>' + (w.done ? '<div class="muted small">' + A.fmtDate(w.done, true) + (w.by ? ' · ' + esc(w.by) : '') + '</div>' : '') + (w.note ? '<div class="muted small">' + esc(w.note) + '</div>' : '') + '</td>' +
            '<td style="white-space:nowrap">' + (w.status === 'menunggu' ? '<button type="button" class="ars-btn sm" data-ok="' + esc(w.id) + '">' + L('Sudah ditransfer', 'Transferred') + '</button> <button type="button" class="ars-btn line sm" data-no="' + esc(w.id) + '">' + L('Tolak', 'Reject') + '</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<p class="muted">' + L('Tidak ada penarikan pada filter ini.', 'No withdrawals in this filter.') + '</p>') + '</div>';
    var rf = j.referrers || [];
    html += '<div class="card"><h3>' + L('Pengajak teratas', 'Top referrers') + '</h3>' + (rf.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Email</th><th>' + L('Teman', 'Friends') + '</th><th>' + L('Transaksi', 'Purchases') + '</th><th>' + L('Nilai transaksi', 'Sales') + '</th><th>' + L('Bonus uang', 'Cash') + '</th><th>' + L('Saldo', 'Balance') + '</th><th>' + L('Hari bonus', 'Bonus days') + '</th></tr></thead><tbody>' +
      rf.slice(0, 50).map(function (r) { return '<tr><td>' + esc(r.email) + '</td><td>' + r.friends + '</td><td>' + r.trx + '</td><td>' + A.rupiah(r.sales) + '</td><td>' + A.rupiah(r.money) + '</td><td>' + A.rupiah(r.balance) + '</td><td>' + r.days + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="muted">' + L('Belum ada data.', 'No data yet.') + '</p>') + '</div>';
    var rc = j.recent || [];
    html += '<div class="card"><h3>' + L('Transaksi lewat Ajak Teman', 'Purchases through Invite Friends') + '</h3>' + (rc.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>' + L('Waktu', 'Time') + '</th><th>' + L('Pengajak', 'Referrer') + '</th><th>' + L('Teman', 'Friend') + '</th><th>' + L('Paket', 'Plan') + '</th><th>' + L('Transaksi', 'Amount') + '</th><th>' + L('Bonus', 'Reward') + '</th></tr></thead><tbody>' +
      rc.slice(0, 100).map(function (r) { return '<tr><td>' + A.fmtDate(r.time, true) + '<div class="muted small">' + esc(r.trx) + '</div></td><td>' + esc(r.referrer) + '</td><td>' + esc(r.friend) + '</td><td>' + esc(r.plan) + '</td><td>' + A.rupiah(r.amount) + '</td><td>' + (r.kind === 'uang' ? A.rupiah(r.commission) : r.days + L(' hari', ' days')) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<p class="muted">' + L('Belum ada transaksi.', 'No purchases yet.') + '</p>') +
      '<p class="muted small">' + L('Aturan saat ini (ubah di lembar "pengaturan" server): bonus uang ', 'Current rules (edit in the server "pengaturan" sheet): cash ') + j.rules.percent + '%, ' + L('minimal tarik ', 'minimum withdrawal ') + A.rupiah(j.rules.minWithdraw) + ', ' + j.rules.months + L(' bulan sejak teman mendaftar, masa aktif ', ' months from sign-up, time ') + j.rules.daysPercent + '% (min ' + j.rules.daysMin + L(' hari', ' days') + ').</p></div>';
    body.innerHTML = html;
    $$('#admSeg button').forEach(function (b) { b.onclick = function () { adminFilter = b.dataset.f; drawAdmin(body, s, j); }; });
    $('#admRe').onclick = function () { adminTab(body, s); };
    $('#admCsv').onclick = function () {
      download('arsitu-penarikan.csv', csv([['id', 'waktu', 'email', 'nama', 'jumlah', 'metode', 'penyedia', 'nomor', 'atas_nama', 'status', 'diproses', 'oleh', 'catatan']].concat((j.withdrawals || []).map(function (w) { return [w.id, w.time, w.email, w.name, w.amount, w.method, w.provider, w.number, w.holder, w.status, w.done, w.by, w.note]; }))));
    };
    $$('[data-copy]', body).forEach(function (b) { b.onclick = function () { copyText(b.dataset.copy); }; });
    function act(id, status, title, label, required, okText) {
      ask(title, label, { required: required, ok: okText, danger: status === 'ditolak', text: id }).then(function (note) {
        if (note === null) return;
        A.post({ a: 'adminWithdrawal', session: true, id: id, status: status, note: note }).then(function () { toast(status === 'ditransfer' ? L('Ditandai sudah ditransfer. Email terkirim ke pengguna.', 'Marked as transferred. The user was emailed.') : L('Penarikan ditolak, saldo dikembalikan.', 'Rejected; the balance was returned.'), 'ok'); adminTab(body, s); },
          function (e) { toast(A.errText(e), 'err'); });
      });
    }
    $$('[data-ok]', body).forEach(function (b) { b.onclick = function () { act(b.dataset.ok, 'ditransfer', L('Tandai sudah ditransfer', 'Mark as transferred'), L('Nomor referensi transfer (opsional)', 'Transfer reference (optional)'), false, L('Simpan', 'Save')); }; });
    $$('[data-no]', body).forEach(function (b) { b.onclick = function () { act(b.dataset.no, 'ditolak', L('Tolak penarikan', 'Reject withdrawal'), L('Alasan (dikirim ke pengguna)', 'Reason (sent to the user)'), true, L('Tolak', 'Reject')); }; });
  }

  function profileTab(body, s) {
    body.innerHTML = '<div class="card"><h3>' + L('Profil', 'Profile') + '</h3><form id="pf"><div class="form-row"><div><label class="ars-label">' + L('Nama', 'Name') + '</label><input class="ars-input" id="pfName" value="' + esc(s.name) + '" required></div><div><label class="ars-label">Email</label><input class="ars-input" value="' + esc(s.email) + '" disabled></div></div><button class="ars-btn" style="margin-top:14px">' + L('Simpan', 'Save') + '</button></form></div>' +
      '<div class="card"><h3>' + (s.hasPassword ? L('Ganti kata sandi', 'Change password') : L('Buat kata sandi', 'Create a password')) + '</h3><p class="muted small" style="margin-top:0">' + (s.hasPassword ? L('Mengganti kata sandi akan mengeluarkan akun ini dari perangkat lain.', 'Changing the password signs this account out on other devices.') : L('Akun Google Anda dapat juga diberi kata sandi, misalnya untuk masuk di perangkat bersama di lapangan.', 'You can add a password to your Google account, e.g. to sign in on shared field devices.')) + '</p>' +
      '<form id="pw"><div class="form-row">' + (s.hasPassword ? '<div><label class="ars-label">' + L('Kata sandi saat ini', 'Current password') + '</label><input class="ars-input" type="password" id="pwOld" autocomplete="current-password" required></div>' : '') +
      '<div><label class="ars-label">' + L('Kata sandi baru', 'New password') + '</label><input class="ars-input" type="password" id="pwNew" autocomplete="new-password" minlength="8" required><div class="ars-help">' + L('Minimal 8 karakter, huruf dan angka.', 'At least 8 characters, letters and numbers.') + '</div></div></div><button class="ars-btn" style="margin-top:14px">' + L('Simpan kata sandi', 'Save password') + '</button></form></div>' +
      '<div class="card"><h3>' + L('Sesi', 'Sessions') + '</h3><p class="muted small" style="margin-top:0">' + L('Keluar dari semua perangkat, misalnya bila ponsel hilang.', 'Sign out of every device, e.g. if a phone is lost.') + '</p><button class="ars-btn line" id="lo">' + L('Keluar dari semua perangkat', 'Sign out everywhere') + '</button></div>';
    $('#pf').onsubmit = function (e) { e.preventDefault(); A.updateProfile($('#pfName').value.trim()).then(function () { toast(L('Profil disimpan.', 'Profile saved.'), 'ok'); renderAcct(); renderMember(); }, function (er) { toast(A.errText(er), 'err'); }); };
    $('#pw').onsubmit = function (e) { e.preventDefault(); A.setPassword(($('#pwOld') || {}).value || '', $('#pwNew').value).then(function () { toast(L('Kata sandi disimpan.', 'Password saved.'), 'ok'); renderMember(); }, function (er) { toast(A.errText(er), 'err'); }); };
    $('#lo').onclick = function () { A.logoutAll().then(function () { toast(L('Semua sesi diakhiri.', 'All sessions ended.')); location.hash = '#/'; renderAcct(); route(); }, function (er) { toast(A.errText(er), 'err'); }); };
  }

  if (!A.enabled()) console.info('ARsitu: serverUrl kosong di config.js, login dan langganan tidak aktif.');
  A.setLang(A.lang());
  applyLang();
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.getRegistrations().catch(function () {});
})();
