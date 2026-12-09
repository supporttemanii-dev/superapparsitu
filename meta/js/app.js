/*
 * ARsitu Meta: application shell, projects, dashboard, references, team and settings.
 * Routes: #/ projects · #/p/<id>/<tab> review workspace (tabs below)
 * Screens in other files: screen.js (screening), extract.js (extraction, risk of bias), analysis.js, report.js.
 * Copyright (c) 2026 Anom Harjana & Rita Primayuni (ARsitu).
 */
const Meta = (() => {
  const T = MetaTools;
  const S = { projects: null, limits: null, project: null, be: null, state: null, refs: new Map(), sync: '', ext: null, robs: null, members: null, ui: {}, timer: null };
  const ROLE = () => ({ owner: L('Pemilik review', 'Review owner'), manager: L('Reviewer utama', 'Lead reviewer'), reviewer: 'Reviewer', viewer: L('Pengamat', 'Observer') });
  const ROLE_HELP = () => ({ manager: L('impor, pengaturan, resolusi konflik, konsensus ekstraksi', 'import, settings, conflict resolution, extraction consensus'), reviewer: L('skrining, ekstraksi, penilaian risiko bias', 'screening, extraction, risk-of-bias assessment'), viewer: L('melihat semua data dan hasil', 'view all data and results') });
  const STAGE = () => ({ ta: L('Skrining judul/abstrak', 'Title/abstract screening'), ft: L('Skrining full-text', 'Full-text screening'), included: L('Disertakan', 'Included'), excluded_ta: L('Dikeluarkan (judul/abstrak)', 'Excluded (title/abstract)'), excluded_ft: L('Dikeluarkan (full-text)', 'Excluded (full text)'), duplicate: L('Duplikat', 'Duplicate') });
  const STAGE_CHIP = { ta: 'info', ft: 'warn', included: 'ok', excluded_ta: 'gray', excluded_ft: 'bad', duplicate: 'gray' };
  const app = () => $('#app');
  const go = (h) => { if (location.hash === h) route(); else location.hash = h; };
  const can = (what) => { const r = S.state ? S.state.role : (S.project && S.project.role); return { lead: r === 'owner' || r === 'manager', vote: r === 'owner' || r === 'manager' || r === 'reviewer', owner: r === 'owner', view: !!r }[what]; };
  const isLocal = () => !!(S.project && S.project.local);
  const settings = () => (S.state && S.state.settings) || {};
  const dec = () => (ARSITU.lang() === 'en' ? '.' : ',');
  const me = () => String((S.state && S.state.email) || ARSITU.email() || '').toLowerCase();

  // defaults for every settings key (merged with what the project stored)
  function cfg(key) {
    const s = settings();
    const def = {
      protocol: { title: '', question: '', p: '', i: '', c: '', o: '', include: '', exclude: '', registration: '', design: 'rct' },
      screening: { reviewersTA: isLocal() ? 1 : 2, reviewersFT: isLocal() ? 1 : 2, reasons: T.REASONS.map(r => L(r[0], r[1])), include: [], exclude: [] },
      extraction: { reviewers: 1, form: T.FORM.map(sec => ({ id: sec.id, label: L(sec.label[0], sec.label[1]), fields: sec.fields.map(f => ({ id: f.id, label: L(f.label[0], f.label[1]), type: f.type, options: f.options })) })) },
      outcomes: [], rob: { tool: 'rob2' }, prisma: { otherSources: [], automation: 0, removedOther: 0, notRetrieved: 0, registers: [] }, grade: {}, checklist: {}, analyses: { datasets: [] }, search: { history: [] }
    }[key];
    const v = s[key];
    if (v === undefined || v === null) return JSON.parse(JSON.stringify(def));
    if (Array.isArray(def)) return v;
    return Object.assign(JSON.parse(JSON.stringify(def)), v);
  }
  async function saveCfg(key, value) { await S.be.call('settingsSave', { key, value }); S.state.settings[key] = value; }

  // ---------------------------------------------------------------- shell
  function appbar() {
    const s = ARSITU.session(), bar = $('#appbar');
    bar.innerHTML = `<a class="ab-brand" href="#/" aria-label="ARsitu Meta"><span class="ab-tile"><img src="../assets/img/logo-lambang.png" alt=""></span><span class="ab-name"><b>AR</b><span>situ</span> <i>Meta</i></span></a>
      <span id="abSwitch"></span><span class="grow"></span>
      <div class="ab-lang"><button data-l="id" class="${ARSITU.lang() === 'id' ? 'on' : ''}">ID</button><button data-l="en" class="${ARSITU.lang() === 'en' ? 'on' : ''}">EN</button></div>
      <span id="abAcct"></span>`;
    $('#abSwitch').appendChild(ARSITU.moduleMenu('meta'));
    $$('[data-l]', bar).forEach(b => b.onclick = () => { ARSITU.setLang(b.dataset.l); document.documentElement.lang = b.dataset.l; appbar(); route(); });
    const host = $('#abAcct');
    if (s) {
      const b = document.createElement('button'); b.className = 'ab-acct'; b.title = s.email; b.appendChild(ARSITU.avatar(s, 30));
      b.onclick = () => {
        const sh = UI.sheet(`<div class="row" style="gap:12px"><span id="shAv"></span><div class="grow"><b>${esc(s.name || s.email)}</b><div class="small muted">${esc(s.email)}</div><div class="mt">${ARSITU.active('meta') ? `<span class="chip ok">Meta Premium · ${esc(L('sampai ', 'until ')) + esc(fmt.date(ARSITU.until('meta')))}</span>` : `<span class="chip gray">${esc(L('Paket Gratis', 'Free plan'))}</span>`}</div></div></div>
          <div class="list mt2"><a class="li" href="../#/akun">${I('user')}<div class="grow">${esc(L('Area Member (langganan, pembayaran)', 'Member Area (plans, payments)'))}</div>${I('chev', 'chev')}</a>
          <a class="li" href="../#harga">${I('star')}<div class="grow">${esc(L('Paket & harga', 'Plans & pricing'))}</div>${I('chev', 'chev')}</a>
          <button class="li" id="shOut" style="width:100%;text-align:left">${I('out')}<div class="grow">${esc(L('Keluar', 'Sign out'))}</div></button></div>`, { title: L('Akun', 'Account') });
        $('#shAv', sh).appendChild(ARSITU.avatar(s, 46));
        $$('a', sh).forEach(a => a.addEventListener('click', () => sh.remove()));
        $('#shOut', sh).onclick = () => { sh.remove(); ARSITU.logout(); S.projects = null; closeProject(); appbar(); go('#/'); };
      };
      host.appendChild(b);
    } else if (ARSITU.enabled()) {
      const b = document.createElement('button'); b.className = 'btn sm'; b.style.background = '#fff'; b.style.color = 'var(--pri)'; b.textContent = L('Masuk', 'Sign in');
      b.onclick = login; host.appendChild(b);
    }
  }
  function login() { return ARSITU.loginDialog({ why: L('Masuk untuk membuat review tim, mengundang reviewer, dan memakai paket Anda.', 'Sign in to create team reviews, invite reviewers and use your plan.') }).then(ok => { if (ok) { S.projects = null; appbar(); route(); } return ok; }); }
  function upgradeBox(what) {
    return `<div class="card upsell"><div class="row wrap"><div class="grow"><b>${esc(what)}</b><div class="small muted">${esc(L('ARsitu Meta Premium (atau All-in): proyek dan referensi lebih banyak, reviewer lebih banyak.', 'ARsitu Meta Premium (or All-in): more projects, references and reviewers.'))}</div></div><a class="btn sm" href="../#harga">${esc(L('Lihat paket', 'See plans'))}</a></div></div>`;
  }
  function closeProject() { if (S.timer) clearInterval(S.timer); S.timer = null; S.project = null; S.be = null; S.state = null; S.refs = new Map(); S.ext = null; S.robs = null; S.members = null; S.sync = ''; S.ui = {}; }

  // ---------------------------------------------------------------- router
  const TABS = () => [['ringkasan', L('Ringkasan', 'Overview'), 'chart'], ['referensi', L('Referensi', 'References'), 'doc'], ['skrining', L('Judul/abstrak', 'Title/abstract'), 'filter'],
    ['fulltext', 'Full-text', 'clip'], ['ekstraksi', L('Ekstraksi', 'Extraction'), 'table'], ['bias', L('Risiko bias', 'Risk of bias'), 'shield'], ['analisis', L('Analisis', 'Analysis'), 'stats'],
    ['laporan', L('Laporan', 'Report'), 'print'], ['tim', L('Tim', 'Team'), 'users'], ['pengaturan', L('Pengaturan', 'Settings'), 'gear']];
  async function route() {
    const h = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    window.scrollTo(0, 0);
    try {
      if (h[0] === 'p' && h[1]) {
        if (!S.project || S.project.id !== h[1]) { const ok = await openProject(h[1]); if (!ok) return; }
        return workspace(h[2]);
      }
      closeProject();
      return home();
    } catch (e) {
      console.error(e);
      app().innerHTML = `<div class="wrap mt">${UI.empty(ARSITU.errText(e), 'help')}<div class="center"><button class="btn" onclick="location.reload()">${esc(L('Muat ulang', 'Reload'))}</button> <a class="btn line" href="#/">${esc(L('Daftar proyek', 'Projects'))}</a></div></div>`;
    }
  }

  // ---------------------------------------------------------------- projects
  async function home() {
    app().innerHTML = UI.topbar(L('Review saya', 'My reviews'), { noBack: true }) + `<div class="wrap mt" id="hBody">${UI.loader()}</div>`;
    const body = $('#hBody'), signed = ARSITU.signedIn() && ARSITU.enabled();
    let team = [], lim = null, teamErr = '';
    if (signed) { try { const j = await ARSITU.post({ a: 'projects', session: true, app: 'meta' }); team = j.projects || []; lim = j.limits; } catch (e) { teamErr = ARSITU.errText(e); } }
    S.projects = team; S.limits = lim;
    const local = Backend.localList();
    body.innerHTML = `${!team.length && !local.length ? welcomeHtml() : ''}
      <div class="row wrap" style="justify-content:space-between;margin:6px 0 12px"><div class="small muted">${esc(ARSITU.active('meta') ? 'ARsitu Meta Premium' : L('Paket Gratis', 'Free plan'))}${lim ? ' · ' + esc(L('review tim: ', 'team reviews: ')) + team.filter(p => p.role === 'owner').length + '/' + lim.projects + ' · ' + esc(L('referensi/review: ', 'references/review: ')) + fmt.n(lim.records) : ''}</div>
        <div class="row wrap" style="gap:8px"><button class="btn line sm" id="hSample">${I('star')} ${esc(L('Coba review contoh', 'Try an example review'))}</button><button class="btn line sm" id="hRestore">${I('upl')} ${esc(L('Pulihkan cadangan', 'Restore backup'))}</button><button class="btn" id="hNew">${I('plus')} ${esc(L('Review baru', 'New review'))}</button></div></div>
      <h3 class="sec">${I('team')} ${esc(L('Review tim (Google Drive)', 'Team reviews (Google Drive)'))}</h3>
      ${signed ? (teamErr ? `<div class="err">${esc(teamErr)}</div>` : `<div class="pj-grid">${team.map(cardHtml).join('') || `<div class="small muted">${esc(L('Belum ada review tim. Review tim disimpan di Google Drive pemilik dan dapat dikerjakan beberapa reviewer secara blind.', 'No team reviews yet. Team reviews are stored in the owner\'s Google Drive and several reviewers can screen blind.'))}</div>`}</div>`)
        : ARSITU.enabled() ? `<div class="card"><div class="row wrap"><div class="grow small muted">${esc(L('Masuk untuk membuat review tim dan bekerja bersama reviewer lain.', 'Sign in to create team reviews and work with other reviewers.'))}</div><button class="btn sm" id="hIn">${esc(L('Masuk / Daftar', 'Sign in / Register'))}</button></div></div>` : `<div class="small muted">${esc(L('Server ARsitu belum diatur (config.js). Review lokal tetap bisa dipakai.', 'The ARsitu server is not set (config.js). Local reviews still work.'))}</div>`}
      <h3 class="sec mt2">${I('tablet')} ${esc(L('Review lokal (di browser ini)', 'Local reviews (in this browser)'))}</h3>
      <div class="pj-grid">${local.map(cardHtml).join('') || `<div class="small muted">${esc(L('Review lokal disimpan di browser ini saja, untuk satu pengguna. Cocok untuk mencoba atau review mandiri. Buat cadangan secara berkala.', 'Local reviews stay in this browser only, for one user. Good for trying out or solo reviews. Back them up regularly.'))}</div>`}</div>`;
    $$('.pj-card', body).forEach(c => { c.onclick = () => go('#/p/' + c.dataset.id); c.onkeydown = e => { if (e.key === 'Enter') c.click(); }; });
    const tc = ARSITU.tutorialCard && ARSITU.tutorialCard('meta'); if (tc) body.insertBefore(tc, body.firstChild);
    const hi = $('#hIn', body); if (hi) hi.onclick = login;
    $('#hNew', body).onclick = () => newProject(signed, lim, team);
    $('#hSample', body).onclick = async () => {
      const b = $('#hSample', body); b.disabled = true; b.textContent = L('menyiapkan contoh', 'preparing the example');
      try { const p = await MetaSample.create(); go('#/p/' + p.id + '/ringkasan'); } catch (e) { b.disabled = false; UI.toast(e.message === 'LIMIT_PROJECTS' ? L('Paket Gratis hanya untuk 1 review lokal. Hapus review lokal yang ada atau upgrade.', 'The Free plan allows 1 local review. Delete the existing local review or upgrade.') : ARSITU.errText(e), 'bad'); }
    };
    $('#hRestore', body).onclick = () => pickFile('.json', async (f) => { try { const p = await Backend.restoreLocal(JSON.parse(await f.text())); UI.toast(L('Cadangan dipulihkan', 'Backup restored'), 'ok'); go('#/p/' + p.id); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); } });
  }
  function cardHtml(p) {
    return `<div class="pj-card" data-id="${esc(p.id)}" style="--pc:${p.local ? '#B8842F' : p.role === 'owner' ? '#0E8C86' : '#0B4F52'}" tabindex="0" role="button">
      <div class="row"><b class="grow">${esc(p.name)}</b><span class="chip ${p.local ? 'warn' : p.role === 'owner' ? 'ok' : 'gray'}">${esc(p.local ? L('Lokal', 'Local') : (ROLE()[p.role] || p.role))}</span></div>
      ${p.description ? `<div class="small muted">${esc(p.description)}</div>` : ''}
      <div class="row small muted">${p.local ? `${I('tablet')} ${esc(L('browser ini', 'this browser'))}` : `${I('users')} ${p.members || 1} · ${p.connector ? `<span>${I('check')} ${esc(L('terhubung', 'connected'))}</span>` : `<span style="color:var(--warn)">${esc(L('konektor belum diatur', 'connector not set'))}</span>`}`}</div></div>`;
  }
  function welcomeHtml() {
    const f = [['filter', L('Skrining blind 2 reviewer', 'Blind two-reviewer screening'), L('Judul/abstrak dan full-text, konflik, alasan eksklusi', 'Title/abstract and full text, conflicts, exclusion reasons')],
      ['doc', L('Impor & pencarian', 'Import & search'), L('RIS, PubMed, BibTeX, CSV, Scopus, WoS; cari PubMed/Europe PMC; deduplikasi', 'RIS, PubMed, BibTeX, CSV, Scopus, WoS; search PubMed/Europe PMC; de-duplication')],
      ['table', L('Ekstraksi & risiko bias', 'Extraction & risk of bias'), 'RoB 2, ROBINS-I, QUADAS-2, NOS, JBI'],
      ['stats', L('Meta-analisis lengkap', 'Full meta-analysis'), L('Fixed/random (REML, DL, HKSJ), subgrup, meta-regresi, bias publikasi, DTA, network', 'Fixed/random (REML, DL, HKSJ), subgroups, meta-regression, publication bias, DTA, network')],
      ['print', 'PRISMA 2020 & GRADE', L('Diagram alur otomatis, checklist, tabel SoF, laporan Word', 'Automatic flow diagram, checklist, SoF table, Word report')]];
    return `<div class="hero-c"><img src="../assets/img/logo-bertumpuk.png" alt="ARsitu" style="height:110px"><h1>ARsitu Meta</h1><p class="muted">${esc(L('Systematic review dan meta-analisis dalam satu tempat: dari impor referensi sampai diagram PRISMA, forest plot, dan laporan.', 'Systematic reviews and meta-analysis in one place: from importing references to the PRISMA diagram, forest plots and the report.'))}</p></div>
      <div class="feat-grid mb">${f.map(x => `<div class="card feat">${I(x[0])}<div><b>${esc(x[1])}</b><div class="small muted">${esc(x[2])}</div></div></div>`).join('')}</div>`;
  }
  function newProject(signed, lim, team) {
    const own = team.filter(p => p.role === 'owner').length, teamFull = lim && own >= lim.projects, localFull = !ARSITU.active('meta') && Backend.localList().length >= 1;
    const sh = UI.sheet(`<form id="np"><div class="field"><label>${esc(L('Judul review', 'Review title'))}</label><input class="inp" name="name" required maxlength="120" placeholder="${esc(L('mis. Latihan fisik dan tekanan darah pada lansia', 'e.g. Exercise and blood pressure in older adults'))}"></div>
      <div class="field"><label>${esc(L('Deskripsi (opsional)', 'Description (optional)'))}</label><textarea class="inp" name="description" rows="2"></textarea></div>
      <div class="field"><label>${esc(L('Tempat penyimpanan', 'Storage'))}</label>
        <label class="opt-card"><input type="radio" name="kind" value="team" ${signed && !teamFull ? 'checked' : 'disabled'}><span><b>${esc(L('Tim (Google Drive)', 'Team (Google Drive)'))}</b><br><span class="small muted">${esc(L('Kolaborasi beberapa reviewer, skrining blind. Data di Drive Anda melalui Konektor Data.', 'Several reviewers, blind screening. Data in your Drive through the Data Connector.'))}${!signed ? ' ' + esc(L('(perlu masuk)', '(sign-in needed)')) : teamFull ? ' ' + esc(L('(batas paket tercapai)', '(plan limit reached)')) : ''}</span></span></label>
        <label class="opt-card"><input type="radio" name="kind" value="local" ${!(signed && !teamFull) && !localFull ? 'checked' : ''} ${localFull ? 'disabled' : ''}><span><b>${esc(L('Lokal (browser ini)', 'Local (this browser)'))}</b><br><span class="small muted">${esc(L('Satu pengguna, tanpa server. Cocok untuk mencoba.', 'One user, no server. Good for trying out.'))}${localFull ? ' ' + esc(L('(paket Gratis: 1 review lokal)', '(Free plan: 1 local review)')) : ''}</span></span></label></div>
      <button class="btn block">${I('plus')} ${esc(L('Buat review', 'Create review'))}</button></form>${teamFull || localFull ? upgradeBox(L('Batas paket Gratis', 'Free plan limit')) : ''}`, { title: L('Review baru', 'New review') });
    $('#np', sh).onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(e.target), kind = fd.get('kind');
      if (!kind) { UI.toast(L('Pilih tempat penyimpanan', 'Choose a storage'), 'bad'); return; }
      try {
        if (kind === 'team') { const r = await ARSITU.post({ a: 'projectCreate', session: true, app: 'meta', name: fd.get('name'), description: fd.get('description') }); sh.close(); UI.toast(L('Review dibuat. Pasang Konektor Data untuk menyimpan datanya.', 'Review created. Install the Data Connector to store its data.'), 'ok'); go('#/p/' + r.project.id + '/pengaturan'); }
        else { const p = await Backend.createLocal(String(fd.get('name')), String(fd.get('description') || '')); sh.close(); go('#/p/' + p.id + '/pengaturan'); }
      } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); }
    };
  }
  async function openProject(id) {
    closeProject();
    app().innerHTML = `<div class="wrap mt">${UI.loader(L('Membuka review', 'Opening the review'))}</div>`;
    let p = null;
    if (id.charAt(0) === 'L') p = Backend.localList().find(x => x.id === id);
    else {
      if (!ARSITU.signedIn()) { app().innerHTML = `<div class="wrap narrow mt2"><div class="card"><h3>ARsitu Meta</h3><p class="muted">${esc(L('Masuk untuk membuka review tim ini.', 'Sign in to open this team review.'))}</p><button class="btn" id="oIn">${esc(L('Masuk', 'Sign in'))}</button></div></div>`; $('#oIn').onclick = login; return false; }
      const j = await ARSITU.post({ a: 'projects', session: true, app: 'meta' }); S.projects = j.projects || []; S.limits = j.limits;
      p = S.projects.find(x => x.id === id);
    }
    if (!p) { app().innerHTML = UI.topbar(L('Review', 'Review')) + `<div class="wrap mt">${UI.empty(L('Review tidak ditemukan atau Anda bukan anggotanya.', 'Review not found, or you are not a member.'), 'folder')}</div>`; bindBack('#/'); return false; }
    S.project = p;
    if (!p.local && !p.connector) { S.state = { role: p.role, settings: {}, imports: [], counts: {}, total: 0 }; return true; }
    S.be = await Backend.open(p);
    S.state = await S.be.call('state');
    await loadRefs(true);
    if (!p.local) S.timer = setInterval(() => { if (document.visibilityState === 'visible' && S.be) loadRefs(false).then(n => { if (n && S.ui.onSync) S.ui.onSync(); }).catch(() => {}); }, 45000);
    return true;
  }
  async function loadRefs(full) {
    if (!S.be) return 0;
    let off = 0, n = 0, since = full ? '' : S.sync, srv = '';
    for (;;) {
      const j = await S.be.call('refs', { offset: off, limit: 2000, since });
      j.refs.forEach(r => S.refs.set(r.id, r)); n += j.refs.length; srv = j.serverTime;
      off += j.refs.length; if (off >= j.total || !j.refs.length) break;
    }
    S.sync = srv;
    return n;
  }
  function refList(stage) { const a = Array.from(S.refs.values()); return stage ? a.filter(r => (Array.isArray(stage) ? stage.indexOf(r.tahap) >= 0 : r.tahap === stage)) : a; }
  async function refreshState() { S.state = Object.assign(S.state, await S.be.call('state')); }
  function bindBack(to) { const b = $('[data-back]', app()); if (b) b.onclick = () => (to ? go(to) : history.back()); }
  function pickFile(accept, cb, multiple) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; if (multiple) i.multiple = true; i.onchange = () => { if (i.files.length) cb(multiple ? Array.from(i.files) : i.files[0]); }; i.click(); }

  // ---------------------------------------------------------------- workspace
  function tabsFor() { return TABS().filter(t => !(t[0] === 'tim' && isLocal())); }
  async function workspace(tab) {
    const p = S.project, tabs = tabsFor();
    if (!tab || !tabs.some(t => t[0] === tab)) tab = (!p.local && !p.connector) ? (p.role === 'owner' ? 'pengaturan' : 'tim') : 'ringkasan';
    S.ui.onSync = null;
    app().innerHTML = UI.topbar(p.name, { right: `<span class="chip" style="background:rgba(255,255,255,.18);color:#fff">${esc(p.local ? L('Lokal', 'Local') : ROLE()[S.state.role] || S.state.role)}</span>` }) +
      `<div class="ptabs" role="tablist"><div class="wrap">${tabs.map(t => `<a role="tab" href="#/p/${esc(p.id)}/${t[0]}" class="${t[0] === tab ? 'on' : ''}">${I(t[2])}<span>${esc(t[1])}</span></a>`).join('')}</div></div><div class="wrap mt" id="pBody">${UI.loader()}</div>`;
    bindBack('#/');
    try { const on = document.querySelector('.ptabs a.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { /* ignore */ }
    const body = $('#pBody');
    if (!p.local && !p.connector && tab !== 'pengaturan' && tab !== 'tim') {
      body.innerHTML = p.role === 'owner' ? `<div class="card">${esc(L('Pasang dulu Konektor Data untuk menyimpan data review di Google Drive Anda.', 'First install the Data Connector to keep the review data in your Google Drive.'))} <a href="#/p/${esc(p.id)}/pengaturan">${esc(L('Buka Pengaturan', 'Open Settings'))}</a></div>` : UI.empty(L('Pemilik review belum memasang Konektor Data. Coba lagi nanti.', 'The review owner has not installed the Data Connector yet. Try again later.'), 'lock');
      return;
    }
    try {
      const screens = { ringkasan: tabOverview, referensi: tabRefs, skrining: (b) => MetaScreen.render(b, 'ta'), fulltext: (b) => MetaScreen.render(b, 'ft'), ekstraksi: (b) => MetaExtract.extraction(b), bias: (b) => MetaExtract.rob(b), analisis: (b) => MetaAnalysis.render(b), laporan: (b) => MetaReport.render(b), tim: tabTeam, pengaturan: tabSettings };
      await screens[tab](body);
    } catch (e) { console.error(e); body.innerHTML = `<div class="err">${esc(ARSITU.errText(e))}</div>`; }
  }

  // ---------------------------------------------------------------- overview
  function counts() {
    const c = { total: 0, duplicate: 0, ta: 0, ft: 0, included: 0, excluded_ta: 0, excluded_ft: 0, taMine: 0, ftMine: 0, taConflict: 0, ftConflict: 0 };
    refList().forEach(r => {
      c.total++; c[r.tahap] = (c[r.tahap] || 0) + 1;
      ['ta', 'ft'].forEach(st => { if (r.tahap !== st) return; const v = r.votes[st]; if (v.conflict) c[st + 'Conflict']++; else if (!v.mine && v.n < v.need) c[st + 'Mine']++; });
    });
    return c;
  }
  async function tabOverview(body) {
    const c = counts(), pr = cfg('protocol'), p = S.project, lead = can('lead');
    const bar = (a, b) => `<div class="bar"><i style="width:${b ? Math.round(100 * a / b) : 0}%"></i></div>`;
    const screened = c.total - c.duplicate, taDone = screened - c.ta;
    body.innerHTML = `<div class="kpis">
        <div class="kpi"><span>${esc(L('Referensi diimpor', 'References imported'))}</span><b>${fmt.n(c.total)}</b><small>${fmt.n(c.duplicate)} ${esc(L('duplikat', 'duplicates'))}</small></div>
        <div class="kpi"><span>${esc(L('Judul/abstrak', 'Title/abstract'))}</span><b>${fmt.n(taDone)}/${fmt.n(screened)}</b>${bar(taDone, screened)}</div>
        <div class="kpi"><span>Full-text</span><b>${fmt.n(c.included + c.excluded_ft)}/${fmt.n(c.ft + c.included + c.excluded_ft)}</b>${bar(c.included + c.excluded_ft, c.ft + c.included + c.excluded_ft)}</div>
        <div class="kpi ok"><span>${esc(L('Studi disertakan', 'Studies included'))}</span><b>${fmt.n(c.included)}</b><small>${fmt.n(c.excluded_ta + c.excluded_ft)} ${esc(L('dikeluarkan', 'excluded'))}</small></div></div>
      <div class="grid2 mt">
        <div class="card"><h3>${esc(L('Tugas saya', 'My tasks'))}</h3><div class="list flat">
          ${taskLi('skrining', 'filter', L('Skrining judul/abstrak', 'Title/abstract screening'), c.taMine, L('menunggu suara Anda', 'waiting for your vote'))}
          ${taskLi('fulltext', 'clip', L('Skrining full-text', 'Full-text screening'), c.ftMine, L('menunggu suara Anda', 'waiting for your vote'))}
          ${lead ? taskLi('skrining', 'branch', L('Konflik judul/abstrak', 'Title/abstract conflicts'), c.taConflict, L('perlu diputuskan', 'to resolve'), 'konflik') : ''}
          ${lead ? taskLi('fulltext', 'branch', L('Konflik full-text', 'Full-text conflicts'), c.ftConflict, L('perlu diputuskan', 'to resolve'), 'konflik') : ''}
          ${taskLi('ekstraksi', 'table', L('Ekstraksi data', 'Data extraction'), c.included, L('studi disertakan', 'included studies'))}</div></div>
        <div class="card"><h3>${esc(L('Protokol', 'Protocol'))}</h3>${pr.title || pr.question ? `<b>${esc(pr.title || p.name)}</b><p class="small">${esc(pr.question)}</p>${pr.registration ? `<div class="small muted">${esc(L('Registrasi: ', 'Registration: ')) + esc(pr.registration)}</div>` : ''}
          <div class="pico small">${[['P', pr.p], ['I', pr.i], ['C', pr.c], ['O', pr.o]].filter(x => x[1]).map(x => `<div><b>${x[0]}</b> ${esc(x[1])}</div>`).join('')}</div>` : `<p class="small muted">${esc(L('Belum diisi. Tulis pertanyaan review dan kriteria kelayakan agar reviewer menilai dengan acuan yang sama.', 'Not filled in yet. Write the review question and eligibility criteria so reviewers judge against the same reference.'))}</p>`}
          ${lead ? `<a class="btn sm line mt" href="#/p/${esc(p.id)}/pengaturan">${I('edit')} ${esc(L('Ubah protokol', 'Edit protocol'))}</a>` : ''}</div></div>
      <div class="card mt"><h3>${esc(L('Alur PRISMA (sementara)', 'PRISMA flow (so far)'))}</h3><div class="fig" id="ovPrisma"></div></div>
      ${lead && !isLocal() ? `<div class="card mt"><h3>${esc(L('Aktivitas terbaru', 'Recent activity'))}</h3><div id="ovLog" class="small">${UI.loader()}</div></div>` : ''}`;
    $$('[data-preset]', body).forEach(x => x.addEventListener('click', () => { S.ui.preset = x.dataset.preset; }));
    $('#ovPrisma', body).innerHTML = MetaReport.prismaSvg();
    const lg = $('#ovLog', body);
    if (lg) S.be.call('log').then(j => { lg.innerHTML = `<div class="list flat">${j.items.slice(0, 12).map(x => `<div class="li"><div class="grow"><b>${esc(x.action)}</b> <span class="muted">${esc(x.detail)}</span><div class="muted">${esc(x.email)} · ${esc(fmt.dt(x.at))}</div></div></div>`).join('') || esc(L('Belum ada aktivitas.', 'No activity yet.'))}</div>`; }).catch(e => { lg.textContent = ARSITU.errText(e); });
    S.ui.onSync = () => tabOverview(body);
  }
  function taskLi(tab, ico, title, n, sub, q) { return `<a class="li" href="#/p/${esc(S.project.id)}/${tab}" data-preset="${q || 'mine'}">${I(ico)}<div class="grow"><div class="li-t">${esc(title)}</div><div class="li-s">${fmt.n(n)} ${esc(sub)}</div></div>${n ? `<span class="chip ${q ? 'warn' : 'info'}">${fmt.n(n)}</span>` : ''}${I('chev', 'chev')}</a>`; }

  // ---------------------------------------------------------------- references
  async function tabRefs(body) {
    const lead = can('lead'), st = S.state, ui = S.ui.refs = S.ui.refs || { q: '', stage: '', page: 0 };
    const all = refList(), lim = st.limits || {};
    body.innerHTML = `${lead ? `<div class="grid2">
        <div class="card"><h3>${I('upl')} ${esc(L('Impor berkas', 'Import files'))}</h3>
          <p class="small muted" style="margin-top:0">${esc(L('RIS (EndNote, Zotero, Mendeley, Scopus, Embase, Ovid), PubMed .nbib/.txt, Web of Science .txt, BibTeX, atau CSV. Beberapa berkas sekaligus boleh.', 'RIS (EndNote, Zotero, Mendeley, Scopus, Embase, Ovid), PubMed .nbib/.txt, Web of Science .txt, BibTeX or CSV. Several files at once are fine.'))}</p>
          <button class="btn" id="rImp">${I('upl')} ${esc(L('Pilih berkas', 'Choose files'))}</button></div>
        <div class="card"><h3>${I('globe')} ${esc(L('Cari PubMed / Europe PMC', 'Search PubMed / Europe PMC'))}</h3>
          <p class="small muted" style="margin-top:0">${esc(L('Jalankan string pencarian langsung dari aplikasi; hasil dan strateginya tercatat untuk PRISMA.', 'Run a search string from the app; results and the strategy are recorded for PRISMA.'))}</p>
          <button class="btn line" id="rSearch">${I('globe')} ${esc(L('Mulai pencarian', 'Start a search'))}</button></div></div>` : ''}
      <div class="card mt"><h3>${esc(L('Riwayat impor', 'Import history'))} <span class="chip">${st.imports.length}</span></h3>
        ${st.imports.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${esc(L('Sumber', 'Source'))}</th><th>${esc(L('Berkas / strategi', 'File / strategy'))}</th><th class="num">${esc(L('Referensi', 'Records'))}</th><th class="num">${esc(L('Duplikat', 'Duplicates'))}</th><th>${esc(L('Tanggal', 'Date'))}</th>${lead ? '<th></th>' : ''}</tr></thead><tbody>
          ${st.imports.map(i => `<tr><td><b>${esc(i.source || '-')}</b></td><td class="wrapcell">${esc(i.file || '')}${i.query ? `<div class="small muted mono">${esc(i.query.slice(0, 160))}</div>` : ''}</td><td class="num">${fmt.n(i.count)}</td><td class="num">${fmt.n(i.duplicates)}</td><td>${esc(fmt.date(i.searchDate || i.at))}</td>${lead ? `<td><button class="ibtn sm" data-del="${esc(i.id)}" title="${esc(L('Hapus impor ini', 'Delete this import'))}">${I('trash')}</button></td>` : ''}</tr>`).join('')}</tbody></table></div>` : `<p class="small muted">${esc(L('Belum ada referensi.', 'No references yet.'))}</p>`}
        <div class="small muted mt">${fmt.n(all.length)} / ${fmt.n(lim.records || 0)} ${esc(L('referensi (batas paket)', 'references (plan limit)'))}</div>
        ${lim.records && all.length >= lim.records && !lim.premium ? upgradeBox(L('Batas referensi paket Gratis tercapai', 'Free plan reference limit reached')) : ''}</div>
      <div class="card mt"><div class="row wrap" style="justify-content:space-between"><h3 style="margin:0">${esc(L('Semua referensi', 'All references'))}</h3>
        <div class="row wrap" style="gap:6px">${lead ? `<button class="btn sm line" id="rDup">${I('copy')} ${esc(L('Cari duplikat', 'Find duplicates'))}</button>` : ''}<button class="btn sm line" id="rRis">${I('dl')} RIS</button><button class="btn sm line" id="rCsv">${I('dl')} CSV</button></div></div>
        <div class="row wrap mt" style="gap:8px"><input class="inp grow" id="rQ" placeholder="${esc(L('Cari judul, penulis, tahun, DOI', 'Search title, author, year, DOI'))}" value="${esc(ui.q)}" style="min-width:200px">
          <select class="inp" id="rStage" style="width:auto"><option value="">${esc(L('Semua tahap', 'All stages'))}</option>${Object.keys(STAGE()).map(k => `<option value="${k}" ${ui.stage === k ? 'selected' : ''}>${esc(STAGE()[k])}</option>`).join('')}</select></div>
        <div id="rList" class="mt"></div></div>`;
    const draw = () => {
      const q = ui.q.toLowerCase(), list = refList().filter(r => (!ui.stage || r.tahap === ui.stage) && (!q || (r.judul + ' ' + r.penulis + ' ' + r.tahun + ' ' + r.doi + ' ' + r.pmid).toLowerCase().indexOf(q) >= 0));
      const per = 50, pages = Math.max(1, Math.ceil(list.length / per)); ui.page = Math.min(ui.page, pages - 1);
      $('#rList', body).innerHTML = `<div class="small muted mb">${fmt.n(list.length)} ${esc(L('referensi', 'references'))}</div><div class="list">${list.slice(ui.page * per, ui.page * per + per).map(r => `<div class="li ref" data-id="${esc(r.id)}"><div class="grow"><div class="li-t">${esc(r.judul || L('(tanpa judul)', '(no title)'))}</div><div class="li-s">${esc(shortAuthors(r.penulis))} · ${esc(r.tahun || 'n.d.')}${r.jurnal ? ' · ' + esc(r.jurnal) : ''}</div></div><span class="chip ${STAGE_CHIP[r.tahap] || 'gray'}">${esc(STAGE()[r.tahap] || r.tahap)}</span></div>`).join('') || UI.empty(L('Tidak ada referensi.', 'No references.'), 'doc')}</div>
        ${pages > 1 ? `<div class="row mt" style="justify-content:center;gap:8px"><button class="btn sm line" id="pgP" ${ui.page ? '' : 'disabled'}>${I('back')}</button><span class="small">${ui.page + 1} / ${pages}</span><button class="btn sm line" id="pgN" ${ui.page < pages - 1 ? '' : 'disabled'}>${I('chev')}</button></div>` : ''}`;
      $$('.ref', body).forEach(li => li.onclick = () => refDetail(li.dataset.id, () => draw()));
      const pp = $('#pgP', body), pn = $('#pgN', body); if (pp) pp.onclick = () => { ui.page--; draw(); }; if (pn) pn.onclick = () => { ui.page++; draw(); };
    };
    draw();
    $('#rQ', body).oninput = (e) => { ui.q = e.target.value; ui.page = 0; draw(); };
    $('#rStage', body).onchange = (e) => { ui.stage = e.target.value; ui.page = 0; draw(); };
    $('#rRis', body).onclick = () => UI.download(fileName('ris'), new Blob([MetaRefs.toRIS(currentFilter())], { type: 'application/x-research-info-systems' }));
    $('#rCsv', body).onclick = () => UI.download(fileName('csv'), new Blob([MetaRefs.toCSV(currentFilter(), [['label', 'Label'], ['judul', 'Title'], ['penulis', 'Authors'], ['tahun', 'Year'], ['jurnal', 'Journal'], ['doi', 'DOI'], ['pmid', 'PMID'], [r => STAGE()[r.tahap], 'Stage'], ['alasan', 'Exclusion reason']])], { type: 'text/csv' }));
    function currentFilter() { const q = ui.q.toLowerCase(); return refList().filter(r => (!ui.stage || r.tahap === ui.stage) && (!q || (r.judul + ' ' + r.penulis + ' ' + r.tahun + ' ' + r.doi).toLowerCase().indexOf(q) >= 0)); }
    if (lead) {
      $('#rImp', body).onclick = () => pickFile('.ris,.txt,.nbib,.bib,.bibtex,.csv,.tsv,.enw', (files) => importDialog(files, () => tabRefs(body)), true);
      $('#rSearch', body).onclick = () => searchDialog(() => tabRefs(body));
      $('#rDup', body).onclick = () => dedupe(null, () => tabRefs(body));
      $$('[data-del]', body).forEach(b => b.onclick = async () => {
        const imp = st.imports.find(x => x.id === b.dataset.del);
        if (!(await UI.confirm(L('Hapus impor ', 'Delete the import ') + '"' + (imp.source || imp.file) + '" ' + L('beserta ', 'with its ') + imp.count + L(' referensi dan semua keputusan skriningnya?', ' references and all their screening decisions?'), L('Hapus', 'Delete'), true))) return;
        try { await S.be.call('importDelete', { id: b.dataset.del }); S.refs = new Map(); await loadRefs(true); await refreshState(); UI.toast(L('Impor dihapus', 'Import deleted'), 'ok'); tabRefs(body); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); }
      });
    }
  }
  function shortAuthors(p) { const a = String(p || '').split(/;\s*/).filter(Boolean); return a.length > 3 ? a.slice(0, 3).join(', ') + ' et al.' : a.join(', ') || L('Tanpa penulis', 'No author'); }
  function fileName(ext) { return (S.project.name || 'arsitu-meta').replace(/[^\w\s-]+/g, '').trim().replace(/\s+/g, '_').slice(0, 60) + '.' + ext; }
  const SOURCES = ['PubMed/MEDLINE', 'Scopus', 'Web of Science', 'Embase', 'CINAHL', 'Cochrane CENTRAL', 'PsycINFO', 'Google Scholar', 'Europe PMC', 'ClinicalTrials.gov', 'Garuda', 'Lainnya / Other'];
  function importDialog(files, done) {
    const parsed = [];
    const sh = UI.sheet(`<div id="impBody">${UI.loader(L('Membaca berkas', 'Reading files'))}</div>`, { title: L('Impor referensi', 'Import references'), wide: true });
    (async () => {
      for (const f of files) { const t = await f.text(); const r = MetaRefs.parse(f.name, t); parsed.push({ file: f.name, format: r.format, records: r.records, source: guessSource(f.name, t, r.format) }); }
      const total = parsed.reduce((s, x) => s + x.records.length, 0), today = new Date().toISOString().slice(0, 10);
      $('#impBody', sh).innerHTML = `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${esc(L('Berkas', 'File'))}</th><th>${esc(L('Format', 'Format'))}</th><th class="num">${esc(L('Referensi', 'Records'))}</th><th>${esc(L('Sumber (basis data)', 'Source (database)'))}</th></tr></thead><tbody>
        ${parsed.map((x, i) => `<tr><td>${esc(x.file)}</td><td>${esc(x.format || L('tidak dikenali', 'not recognised'))}</td><td class="num">${fmt.n(x.records.length)}</td><td><input class="inp sm" list="srcList" data-src="${i}" value="${esc(x.source)}"></td></tr>`).join('')}</tbody></table></div>
        <datalist id="srcList">${SOURCES.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
        <div class="grid2 mt"><div class="field"><label>${esc(L('Tanggal pencarian', 'Search date'))}</label><input class="inp" type="date" id="impDate" value="${today}"></div>
        <div class="field"><label>${esc(L('Strategi pencarian (opsional)', 'Search strategy (optional)'))}</label><textarea class="inp" id="impQ" rows="2" placeholder="(hypertension) AND (exercise)"></textarea></div></div>
        <label class="row small" style="gap:6px"><input type="checkbox" id="impDup" checked> ${esc(L('Cari duplikat setelah impor', 'Look for duplicates after importing'))}</label>
        <div id="impProg" class="mt"></div><button class="btn block mt" id="impGo" ${total ? '' : 'disabled'}>${I('upl')} ${esc(L('Impor ', 'Import ')) + fmt.n(total) + esc(L(' referensi', ' references'))}</button>`;
      $('#impGo', sh).onclick = async () => {
        const btn = $('#impGo', sh); btn.disabled = true;
        $$('[data-src]', sh).forEach(inp => { parsed[inp.dataset.src].source = inp.value.trim(); });
        const prog = $('#impProg', sh); let done1 = 0, newIds = [];
        try {
          for (const x of parsed) {
            if (!x.records.length) continue;
            let importId = '';
            for (let i = 0; i < x.records.length; i += 500) {
              const r = await S.be.call('import', { importId, source: x.source, file: x.file, query: $('#impQ', sh).value, searchDate: $('#impDate', sh).value, records: x.records.slice(i, i + 500) });
              importId = r.importId; newIds = newIds.concat(r.ids); done1 += r.added;
              prog.innerHTML = `<div class="bar big"><i style="width:${Math.round(100 * done1 / total)}%"></i></div><div class="small muted">${fmt.n(done1)} / ${fmt.n(total)}</div>`;
            }
          }
          await loadRefs(true); await refreshState();
          ARSITU.log('import', done1 + ' refs', 'meta');
          sh.close(); UI.toast(fmt.n(done1) + L(' referensi diimpor', ' references imported'), 'ok');
          if ($('#impDup', sh).checked) dedupe(newIds, done); else done();
        } catch (e) { btn.disabled = false; prog.innerHTML = `<div class="err">${esc(ARSITU.errText(e))}</div>`; }
      };
    })().catch(e => { $('#impBody', sh).innerHTML = `<div class="err">${esc(ARSITU.errText(e))}</div>`; });
  }
  function guessSource(name, text, format) {
    const t = String(text).slice(0, 3000);
    if (format === 'medline' || /pubmed/i.test(name)) return 'PubMed/MEDLINE';
    if (/scopus/i.test(name + t)) return 'Scopus'; if (format === 'wos' || /savedrecs|wos/i.test(name)) return 'Web of Science';
    if (/embase/i.test(name + t)) return 'Embase'; if (/cinahl|ebsco/i.test(name + t)) return 'CINAHL'; if (/cochrane|central/i.test(name)) return 'Cochrane CENTRAL';
    return '';
  }
  function searchDialog(done) {
    const sh = UI.sheet(`<form id="sF"><div class="seg" id="sDb"><button type="button" data-db="pubmed" class="on">PubMed</button><button type="button" data-db="epmc">Europe PMC</button></div>
      <div class="field mt"><label>${esc(L('String pencarian', 'Search string'))}</label><textarea class="inp mono" name="q" rows="4" required placeholder='("hypertension"[MeSH] OR "high blood pressure") AND ("exercise"[MeSH] OR "physical activity") AND randomized controlled trial[pt]'></textarea>
      <div class="help">${esc(L('Gunakan sintaks basis data yang dipilih (MeSH, [tiab], AND/OR/NOT). Hasil diambil langsung dari NCBI atau EMBL-EBI oleh browser Anda.', 'Use the syntax of the chosen database (MeSH, [tiab], AND/OR/NOT). Results come straight from NCBI or EMBL-EBI to your browser.'))}</div></div>
      <div class="row wrap" style="gap:8px"><button type="button" class="btn line" id="sCount">${esc(L('Hitung hasil', 'Count results'))}</button><span id="sN" class="small"></span></div>
      <div class="field mt"><label>${esc(L('Ambil paling banyak', 'Fetch at most'))}</label><input class="inp" name="max" type="number" min="1" max="10000" value="1000" style="width:140px"></div>
      <div id="sProg"></div><button class="btn block">${I('dl')} ${esc(L('Ambil dan impor', 'Fetch and import'))}</button></form>`, { title: L('Pencarian literatur', 'Literature search'), wide: true });
    let db = 'pubmed';
    $$('#sDb button', sh).forEach(b => b.onclick = () => { db = b.dataset.db; $$('#sDb button', sh).forEach(x => x.classList.toggle('on', x === b)); $('#sN', sh).textContent = ''; });
    const f = $('#sF', sh);
    $('#sCount', sh).onclick = async () => {
      const q = f.q.value.trim(); if (!q) return; $('#sN', sh).textContent = L('menghitung', 'counting');
      try { const c = db === 'pubmed' ? await MetaSearch.pubmedCount(q) : await MetaSearch.europepmcCount(q); $('#sN', sh).innerHTML = `<b>${fmt.n(c.count)}</b> ${esc(L('hasil', 'results'))}${c.translation ? `<div class="small muted mono">${esc(c.translation.slice(0, 300))}</div>` : ''}`; } catch (e) { $('#sN', sh).innerHTML = `<span class="err">${esc(ARSITU.errText(e))}</span>`; }
    };
    f.onsubmit = async (e) => {
      e.preventDefault(); const q = f.q.value.trim(), max = Math.min(10000, Number(f.max.value) || 1000), prog = $('#sProg', sh), btn = $('button:last-child', f);
      btn.disabled = true;
      const show = (a, b) => { prog.innerHTML = `<div class="bar big"><i style="width:${b ? Math.round(100 * a / b) : 0}%"></i></div><div class="small muted">${esc(L('mengambil ', 'fetching ')) + fmt.n(a)} / ${fmt.n(b)}</div>`; };
      try {
        const r = db === 'pubmed' ? await MetaSearch.pubmed(q, max, show) : await MetaSearch.europepmc(q, max, show);
        const source = db === 'pubmed' ? 'PubMed/MEDLINE' : 'Europe PMC', today = new Date().toISOString().slice(0, 10);
        let importId = '', ids = [];
        for (let i = 0; i < r.records.length; i += 500) { const j = await S.be.call('import', { importId, source, file: L('Pencarian dari aplikasi', 'Search from the app') + ' (' + fmt.n(r.total) + L(' hasil)', ' hits)'), query: q, searchDate: today, records: r.records.slice(i, i + 500) }); importId = j.importId; ids = ids.concat(j.ids); }
        const hist = cfg('search'); hist.history = (hist.history || []).concat([{ db: source, q, total: r.total, fetched: r.records.length, date: today }]).slice(-50);
        if (can('lead')) await saveCfg('search', hist).catch(() => {});
        ARSITU.log('search', source + ' ' + r.records.length, 'meta');
        await loadRefs(true); await refreshState(); sh.close();
        UI.toast(fmt.n(r.records.length) + L(' referensi diimpor dari ', ' references imported from ') + source, 'ok');
        dedupe(ids, done);
      } catch (er) { btn.disabled = false; prog.innerHTML = `<div class="err">${esc(ARSITU.errText(er))}${er.message === 'NETWORK' ? ' ' + esc(L('(periksa koneksi; sebagian jaringan kantor memblokir API ini)', '(check the connection; some office networks block this API)')) : ''}</div>`; }
    };
  }
  // duplicate detection: certain matches are applied, possible ones are shown for a decision
  async function dedupe(newIds, done) {
    const pairs = MetaRefs.findDuplicates(refList());
    const rel = newIds ? pairs.filter(p => newIds.indexOf(p.id) >= 0 || newIds.indexOf(p.of) >= 0) : pairs;
    if (!rel.length) { UI.toast(L('Tidak ada duplikat yang ditemukan', 'No duplicates found'), 'ok'); if (done) done(); return; }
    const sure = rel.filter(p => p.sure), maybe = rel.filter(p => !p.sure);
    if (sure.length) await S.be.call('duplicates', { pairs: sure.map(p => ({ id: p.id, of: p.of })) });
    ARSITU.log('dedupe', sure.length + ' auto', 'meta');
    if (!maybe.length) { await loadRefs(true); await refreshState(); UI.toast(sure.length + L(' duplikat pasti ditandai', ' certain duplicates marked'), 'ok'); if (done) done(); return; }
    await loadRefs(true);
    const sh = UI.sheet(`<p class="small">${esc(sure.length + L(' duplikat pasti (DOI, PMID, atau judul+tahun sama) sudah ditandai. Periksa ', ' certain duplicates (same DOI, PMID or title+year) were marked. Check ') + maybe.length + L(' kemungkinan duplikat berikut:', ' possible duplicates below:'))}</p>
      <div id="dupList">${maybe.map((p, i) => { const a = S.refs.get(p.id), b = S.refs.get(p.of); return `<div class="dup card" data-i="${i}"><div class="small muted">${esc(L('Kemiripan judul ', 'Title similarity ')) + Math.round(p.score * 100)}%</div><div class="grid2"><div><b>${esc(a.judul)}</b><div class="small muted">${esc(shortAuthors(a.penulis))} · ${esc(a.tahun)} · ${esc(a.jurnal)}</div></div><div><b>${esc(b.judul)}</b><div class="small muted">${esc(shortAuthors(b.penulis))} · ${esc(b.tahun)} · ${esc(b.jurnal)}</div></div></div>
        <div class="row mt" style="gap:8px"><button class="btn sm" data-yes="${i}">${esc(L('Duplikat', 'Duplicate'))}</button><button class="btn sm line" data-no="${i}">${esc(L('Bukan duplikat', 'Not a duplicate'))}</button></div></div>`; }).join('')}</div>
      <div class="row mt" style="gap:8px"><button class="btn line grow" id="dAllNo">${esc(L('Lewati semua', 'Skip all'))}</button><button class="btn grow" id="dAllYes">${esc(L('Tandai semua duplikat', 'Mark all as duplicates'))}</button></div>`, { title: L('Kemungkinan duplikat', 'Possible duplicates'), wide: true, onClose: async () => { await loadRefs(true); await refreshState(); if (done) done(); } });
    const decide = async (idx, yes) => { const card = $(`.dup[data-i="${idx}"]`, sh); if (!card || card.classList.contains('done')) return; if (yes) await S.be.call('duplicates', { pairs: [{ id: maybe[idx].id, of: maybe[idx].of }] }); card.classList.add('done'); card.innerHTML = `<div class="small">${esc(yes ? L('Ditandai duplikat', 'Marked as duplicate') : L('Dibiarkan', 'Kept'))}</div>`; };
    $$('[data-yes]', sh).forEach(b => b.onclick = () => decide(Number(b.dataset.yes), true).catch(e => UI.toast(ARSITU.errText(e), 'bad')));
    $$('[data-no]', sh).forEach(b => b.onclick = () => decide(Number(b.dataset.no), false));
    $('#dAllNo', sh).onclick = () => sh.close();
    $('#dAllYes', sh).onclick = async () => { const left = maybe.filter((_, i) => !$(`.dup[data-i="${i}"]`, sh).classList.contains('done')); try { await S.be.call('duplicates', { pairs: left.map(p => ({ id: p.id, of: p.of })) }); sh.close(); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); } };
  }
  function refDetail(id, after) {
    const r = S.refs.get(id); if (!r) return; const lead = can('lead');
    const votes = (st) => { const v = r.votes[st]; if (!v || (!v.all && !v.mine)) return ''; const list = v.all || (v.mine ? [Object.assign({ email: me() }, v.mine)] : []); return `<div class="small"><b>${esc(st === 'ta' ? L('Suara judul/abstrak', 'Title/abstract votes') : L('Suara full-text', 'Full-text votes'))}</b>${list.map(x => `<div>${esc(x.email)}: <span class="chip ${x.decision === 'include' ? 'ok' : x.decision === 'exclude' ? 'bad' : 'warn'}">${esc(decLabel(x.decision))}</span> ${esc(x.reason || '')} <span class="muted">${esc(x.note || '')}</span></div>`).join('')}</div>`; };
    const sh = UI.sheet(`<div class="small muted">${esc(r.label || MetaRefs.label(r))} · <span class="chip ${STAGE_CHIP[r.tahap]}">${esc(STAGE()[r.tahap])}</span>${r.alasan ? ' · ' + esc(r.alasan) : ''}</div>
      <h3 style="margin-top:8px">${esc(r.judul)}</h3><div class="small">${esc(r.penulis)}</div><div class="small muted">${esc([r.jurnal, r.tahun, r.volume && 'vol ' + r.volume, r.halaman].filter(Boolean).join(' · '))}</div>
      <div class="row wrap mt" style="gap:6px">${r.doi ? `<a class="btn sm line" target="_blank" rel="noopener" href="https://doi.org/${esc(r.doi)}">DOI</a>` : ''}${r.pmid ? `<a class="btn sm line" target="_blank" rel="noopener" href="https://pubmed.ncbi.nlm.nih.gov/${esc(r.pmid)}/">PubMed</a>` : ''}${r.url && !r.doi ? `<a class="btn sm line" target="_blank" rel="noopener" href="${esc(r.url)}">URL</a>` : ''}</div>
      <p class="abstract">${esc(r.abstrak || L('(tidak ada abstrak)', '(no abstract)'))}</p>
      ${votes('ta')}${votes('ft')}
      ${r.duplikat_dari ? `<div class="small mt">${esc(L('Duplikat dari: ', 'Duplicate of: '))}<b>${esc((S.refs.get(r.duplikat_dari) || {}).judul || r.duplikat_dari)}</b></div>` : ''}
      ${lead ? `<div class="row wrap mt" style="gap:6px;border-top:1px solid var(--line);padding-top:12px">
        ${r.tahap === 'duplicate' ? `<button class="btn sm line" id="dNot">${esc(L('Bukan duplikat', 'Not a duplicate'))}</button>` : ''}
        ${r.tahap !== 'ta' && r.tahap !== 'duplicate' ? `<button class="btn sm line" id="mvTa">${esc(L('Kembalikan ke skrining judul/abstrak', 'Back to title/abstract screening'))}</button>` : ''}
        ${['included', 'excluded_ft'].indexOf(r.tahap) >= 0 ? `<button class="btn sm line" id="mvFt">${esc(L('Kembalikan ke full-text', 'Back to full text'))}</button>` : ''}
        <button class="btn sm line" id="rEdit">${I('edit')} ${esc(L('Ubah data', 'Edit details'))}</button></div>` : ''}`, { title: L('Referensi', 'Reference'), wide: true });
    const act = async (fn) => { try { await fn(); await loadRefs(false); sh.close(); if (after) after(); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); } };
    const dn = $('#dNot', sh); if (dn) dn.onclick = () => act(() => S.be.call('duplicates', { pairs: [{ id, of: '' }] }));
    const mt = $('#mvTa', sh); if (mt) mt.onclick = async () => { if (await UI.confirm(L('Kembalikan ke skrining judul/abstrak? Keputusan sebelumnya dihapus.', 'Send back to title/abstract screening? Earlier decisions are removed.'), L('Kembalikan', 'Send back'))) act(() => S.be.call('move', { ids: [id], to: 'ta', clearVotes: true })); };
    const mf = $('#mvFt', sh); if (mf) mf.onclick = async () => { if (await UI.confirm(L('Kembalikan ke skrining full-text? Suara full-text dihapus.', 'Send back to full-text screening? Full-text votes are removed.'), L('Kembalikan', 'Send back'))) act(() => S.be.call('move', { ids: [id], to: 'ft', clearVotes: true })); };
    const ed = $('#rEdit', sh); if (ed) ed.onclick = () => {
      sh.close();
      const fields = [['judul', L('Judul', 'Title')], ['penulis', L('Penulis (dipisah ;)', 'Authors (separated by ;)')], ['tahun', L('Tahun', 'Year')], ['jurnal', L('Jurnal', 'Journal')], ['doi', 'DOI'], ['pmid', 'PMID'], ['label', L('Label studi (mis. Smith 2019)', 'Study label (e.g. Smith 2019)')], ['abstrak', L('Abstrak', 'Abstract')]];
      const s2 = UI.sheet(`<form id="eF">${fields.map(f => `<div class="field"><label>${esc(f[1])}</label>${f[0] === 'abstrak' ? `<textarea class="inp" name="${f[0]}" rows="5">${esc(r[f[0]])}</textarea>` : `<input class="inp" name="${f[0]}" value="${esc(r[f[0]])}">`}</div>`).join('')}<button class="btn block">${esc(L('Simpan', 'Save'))}</button></form>`, { title: L('Ubah referensi', 'Edit reference'), wide: true });
      $('#eF', s2).onsubmit = async (e) => { e.preventDefault(); const fd = new FormData(e.target), o = {}; fields.forEach(f => { o[f[0]] = fd.get(f[0]); }); try { const j = await S.be.call('refUpdate', { id, fields: o }); S.refs.set(id, j.ref); s2.close(); if (after) after(); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } };
    };
  }
  function decLabel(d) { return { include: L('Sertakan', 'Include'), exclude: L('Keluarkan', 'Exclude'), maybe: L('Mungkin', 'Maybe') }[d] || d; }

  // ---------------------------------------------------------------- team
  async function tabTeam(body) {
    const p = S.project, owner = S.state.role === 'owner';
    const j = await ARSITU.post({ a: 'members', session: true, id: p.id }); const members = j.members, lim = j.limits || {}, n = members.length - 1;
    body.innerHTML = `${owner ? `<div class="card"><h3>${esc(L('Undang reviewer', 'Invite a reviewer'))}</h3><form id="mAdd" class="row wrap" style="gap:8px;align-items:flex-end">
        <div class="field grow" style="min-width:220px;margin:0"><label>Email</label><input class="inp" type="email" name="email" required placeholder="nama@contoh.com"></div>
        <div class="field" style="margin:0"><label>${esc(L('Peran', 'Role'))}</label><select class="inp" name="role">${['reviewer', 'manager', 'viewer'].map(r => `<option value="${r}">${esc(ROLE()[r])}</option>`).join('')}</select></div>
        <label class="row small" style="gap:6px;margin-bottom:10px"><input type="checkbox" name="notify" checked> ${esc(L('kirim email undangan', 'send an invitation email'))}</label>
        <button class="btn" ${n >= (lim.members || 2) ? 'disabled' : ''}>${I('plus')} ${esc(L('Tambah', 'Add'))}</button></form>
        <div class="help">${n}/${lim.members || 2} ${esc(L('anggota. Anggota masuk dengan email yang sama lalu review ini langsung muncul di ARsitu Meta.', 'members. Members sign in with the same email and the review appears in ARsitu Meta right away.'))}</div>
        <ul class="small muted">${Object.keys(ROLE_HELP()).map(k => `<li><b>${esc(ROLE()[k])}</b>: ${esc(ROLE_HELP()[k])}</li>`).join('')}</ul>
        ${n >= (lim.members || 2) && !lim.premium ? upgradeBox(L('Batas anggota paket Gratis tercapai', 'Free plan member limit reached')) : ''}</div>` : ''}
      <div class="card"><h3>${esc(L('Anggota review', 'Review members'))} <span class="chip">${members.length}</span></h3><div class="list">${members.map(m => `<div class="li"><span class="avatar">${esc((m.name || m.email).charAt(0).toUpperCase())}</span><div class="grow"><b>${esc(m.name || m.email)}</b><div class="small muted">${esc(m.email)}${m.registered ? '' : ' · ' + esc(L('belum punya akun', 'no account yet'))}</div></div>
        ${owner && m.role !== 'owner' ? `<select class="inp sm" data-role="${esc(m.email)}" style="width:auto">${['reviewer', 'manager', 'viewer'].map(r => `<option value="${r}" ${m.role === r ? 'selected' : ''}>${esc(ROLE()[r])}</option>`).join('')}</select><button class="ibtn" data-rm="${esc(m.email)}" title="${esc(L('Keluarkan', 'Remove'))}">${I('trash')}</button>` : `<span class="chip ${m.role === 'owner' ? 'ok' : 'gray'}">${esc(ROLE()[m.role] || m.role)}</span>`}</div>`).join('')}</div></div>`;
    const f = $('#mAdd', body);
    if (f) f.onsubmit = async e => { e.preventDefault(); const fd = new FormData(f); try { await ARSITU.post({ a: 'memberAdd', session: true, id: p.id, email: fd.get('email'), role: fd.get('role'), notify: !!fd.get('notify') }); UI.toast(L('Anggota ditambahkan', 'Member added'), 'ok'); tabTeam(body); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } };
    $$('[data-role]', body).forEach(s => s.onchange = async () => { try { await ARSITU.post({ a: 'memberRole', session: true, id: p.id, email: s.dataset.role, role: s.value }); UI.toast(L('Peran diperbarui', 'Role updated'), 'ok'); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } });
    $$('[data-rm]', body).forEach(b => b.onclick = async () => { if (!(await UI.confirm(L('Keluarkan ', 'Remove ') + b.dataset.rm + L(' dari review? Keputusan yang sudah dibuat tetap tersimpan.', ' from the review? Decisions already made are kept.'), L('Keluarkan', 'Remove'), true))) return; try { await ARSITU.post({ a: 'memberRemove', session: true, id: p.id, email: b.dataset.rm }); tabTeam(body); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } });
  }

  // ---------------------------------------------------------------- settings
  async function tabSettings(body) {
    const p = S.project, lead = can('lead'), ready = isLocal() || !!p.connector;
    body.innerHTML = `${ready ? `<div class="card"><h3>${I('doc')} ${esc(L('Protokol dan kriteria kelayakan', 'Protocol and eligibility criteria'))}</h3><div id="stProto"></div></div>
      <div class="card"><h3>${I('filter')} ${esc(L('Aturan skrining', 'Screening rules'))}</h3><div id="stScreen"></div></div>
      <div class="card"><h3>${I('table')} ${esc(L('Formulir ekstraksi dan hasil (outcome)', 'Extraction form and outcomes'))}</h3><div id="stExtract"></div></div>
      <div class="card"><h3>${I('shield')} ${esc(L('Risiko bias', 'Risk of bias'))}</h3><div id="stRob"></div></div>
      <div class="card"><h3>${I('rocket')} ${esc(L('Bantuan skrining (AI)', 'Screening assistance (AI)'))}</h3><div id="stAI"></div></div>` : ''}
      <div class="card"><h3>${I('folder')} ${esc(isLocal() ? L('Penyimpanan lokal', 'Local storage') : L('Penyimpanan: Konektor Data', 'Storage: Data Connector'))}</h3><div id="stStore"></div></div>`;
    if (ready) {
      protoForm($('#stProto', body), lead); screenForm($('#stScreen', body), lead); MetaExtract.settingsForm($('#stExtract', body), lead);
      robForm($('#stRob', body), lead); aiForm($('#stAI', body));
    }
    storeCard($('#stStore', body));
  }
  function protoForm(el, lead) {
    const pr = cfg('protocol');
    el.innerHTML = `<form id="pF"><div class="field"><label>${esc(L('Judul review', 'Review title'))}</label><input class="inp" name="title" value="${esc(pr.title || S.project.name)}"></div>
      <div class="field"><label>${esc(L('Pertanyaan review', 'Review question'))}</label><textarea class="inp" name="question" rows="2">${esc(pr.question)}</textarea></div>
      <div class="grid2">${[['p', L('Populasi (P)', 'Population (P)')], ['i', L('Intervensi/paparan (I)', 'Intervention/exposure (I)')], ['c', L('Pembanding (C)', 'Comparator (C)')], ['o', L('Hasil (O)', 'Outcomes (O)')]].map(f => `<div class="field"><label>${esc(f[1])}</label><input class="inp" name="${f[0]}" value="${esc(pr[f[0]])}"></div>`).join('')}</div>
      <div class="grid2"><div class="field"><label>${esc(L('Kriteria inklusi', 'Inclusion criteria'))}</label><textarea class="inp" name="include" rows="4">${esc(pr.include)}</textarea></div><div class="field"><label>${esc(L('Kriteria eksklusi', 'Exclusion criteria'))}</label><textarea class="inp" name="exclude" rows="4">${esc(pr.exclude)}</textarea></div></div>
      <div class="grid2"><div class="field"><label>${esc(L('Registrasi (mis. PROSPERO CRD42...)', 'Registration (e.g. PROSPERO CRD42...)'))}</label><input class="inp" name="registration" value="${esc(pr.registration)}"></div>
      <div class="field"><label>${esc(L('Desain studi utama (untuk GRADE)', 'Main study design (for GRADE)'))}</label><select class="inp" name="design"><option value="rct" ${pr.design !== 'obs' ? 'selected' : ''}>${esc(L('Uji acak (mulai dari kepastian tinggi)', 'Randomised trials (start high)'))}</option><option value="obs" ${pr.design === 'obs' ? 'selected' : ''}>${esc(L('Observasional (mulai dari rendah)', 'Observational (start low)'))}</option></select></div></div>
      ${lead ? `<button class="btn">${esc(L('Simpan protokol', 'Save protocol'))}</button>` : ''}</form>`;
    if (!lead) $$('input,textarea,select', el).forEach(x => { x.disabled = true; });
    $('#pF', el).onsubmit = async (e) => { e.preventDefault(); const fd = new FormData(e.target), o = {}; ['title', 'question', 'p', 'i', 'c', 'o', 'include', 'exclude', 'registration', 'design'].forEach(k => { o[k] = String(fd.get(k) || ''); }); try { await saveCfg('protocol', o); UI.toast(L('Protokol disimpan', 'Protocol saved'), 'ok'); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } };
  }
  function screenForm(el, lead) {
    const sc = cfg('screening');
    el.innerHTML = `<form id="sF"><div class="grid2"><div class="field"><label>${esc(L('Reviewer per referensi: judul/abstrak', 'Reviewers per record: title/abstract'))}</label><select class="inp" name="reviewersTA">${[1, 2, 3].map(n => `<option ${sc.reviewersTA === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="field"><label>${esc(L('Reviewer per referensi: full-text', 'Reviewers per record: full text'))}</label><select class="inp" name="reviewersFT">${[1, 2, 3].map(n => `<option ${sc.reviewersFT === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
      <div class="help" style="margin-top:-6px;margin-bottom:12px">${esc(L('Dua reviewer independen (blind) adalah standar Cochrane. Keputusan berlaku bila semua suara sama; bila berbeda menjadi konflik yang diputuskan reviewer utama. Pada judul/abstrak, "Mungkin" dihitung sebagai "Sertakan".', 'Two independent (blind) reviewers is the Cochrane standard. A decision applies when all votes agree; otherwise it becomes a conflict for the lead reviewer. At title/abstract, "Maybe" counts as "Include".'))}</div>
      <div class="field"><label>${esc(L('Alasan eksklusi full-text (satu per baris)', 'Full-text exclusion reasons (one per line)'))}</label><textarea class="inp" name="reasons" rows="6">${esc(sc.reasons.join('\n'))}</textarea></div>
      <div class="grid2"><div class="field"><label>${esc(L('Kata yang disorot hijau (mendukung inklusi)', 'Words highlighted green (towards inclusion)'))}</label><input class="inp" name="include" value="${esc(sc.include.join(', '))}" placeholder="randomized, hypertension"></div>
      <div class="field"><label>${esc(L('Kata yang disorot merah (mendukung eksklusi)', 'Words highlighted red (towards exclusion)'))}</label><input class="inp" name="exclude" value="${esc(sc.exclude.join(', '))}" placeholder="rat, mice, protocol"></div></div>
      ${lead ? `<button class="btn">${esc(L('Simpan aturan', 'Save rules'))}</button>` : ''}</form>`;
    if (!lead) $$('input,textarea,select', el).forEach(x => { x.disabled = true; });
    $('#sF', el).onsubmit = async (e) => {
      e.preventDefault(); const fd = new FormData(e.target), split = (s) => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
      const o = { reviewersTA: Number(fd.get('reviewersTA')), reviewersFT: Number(fd.get('reviewersFT')), reasons: String(fd.get('reasons')).split('\n').map(x => x.trim()).filter(Boolean), include: split(fd.get('include')), exclude: split(fd.get('exclude')) };
      try { await saveCfg('screening', o); await loadRefs(true); UI.toast(L('Aturan skrining disimpan', 'Screening rules saved'), 'ok'); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); }
    };
  }
  function robForm(el, lead) {
    const rb = cfg('rob');
    el.innerHTML = `<div class="field"><label>${esc(L('Alat penilaian bawaan', 'Default assessment tool'))}</label><select class="inp" id="rbTool" ${lead ? '' : 'disabled'}>${Object.keys(T.ROB).map(k => `<option value="${k}" ${rb.tool === k ? 'selected' : ''}>${esc(T.ROB[k].name)}: ${esc(L(T.ROB[k].full[0], T.ROB[k].full[1]))}</option>`).join('')}</select>
      <div class="help">${esc(L('Alat dapat diganti per studi di tab Risiko bias (mis. RoB 2 untuk RCT, ROBINS-I untuk studi non-acak).', 'The tool can be changed per study in the Risk of bias tab (e.g. RoB 2 for RCTs, ROBINS-I for non-randomised studies).'))}</div></div>
      <div class="field"><label>${esc(L('Penilai per studi', 'Assessors per study'))}</label><select class="inp" id="rbN" ${lead ? '' : 'disabled'}>${[1, 2].map(n => `<option ${Number(rb.reviewers || 1) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`;
    const save = async () => { try { await saveCfg('rob', { tool: $('#rbTool', el).value, reviewers: Number($('#rbN', el).value) }); UI.toast(L('Disimpan', 'Saved'), 'ok'); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); } };
    $('#rbTool', el).onchange = save; $('#rbN', el).onchange = save;
  }
  function aiForm(el) {
    const c = MetaAI.load();
    el.innerHTML = `<p class="small" style="margin-top:0"><b>${esc(L('Urutan relevansi lokal', 'Local relevance ranking'))}</b>: ${esc(L('selalu tersedia, tidak mengirim data ke mana pun. Setelah beberapa keputusan, model belajar dari keputusan Anda dan menaruh referensi yang paling mungkin relevan di depan.', 'always available, sends nothing anywhere. After some decisions, a model learns from them and puts the most likely relevant records first.'))}</p>
      <details ${c.key ? 'open' : ''}><summary class="small" style="cursor:pointer;font-weight:650">${esc(L('Saran AI dengan kunci API Anda sendiri (opsional)', 'AI suggestions with your own API key (optional)'))}</summary>
      <form id="aiF" class="mt"><div class="grid2"><div class="field"><label>${esc(L('Penyedia', 'Provider'))}</label><select class="inp" name="provider">${Object.keys(MetaAI.PROVIDERS).map(k => `<option value="${k}" ${c.provider === k ? 'selected' : ''}>${esc(MetaAI.PROVIDERS[k].name)}</option>`).join('')}</select></div>
        <div class="field"><label>${esc(L('Model (kosong = bawaan)', 'Model (empty = default)'))}</label><input class="inp" name="model" value="${esc(c.model)}"></div></div>
        <div class="field"><label>API key</label><input class="inp" name="key" type="password" value="${esc(c.key)}" autocomplete="off"></div>
        <div class="field"><label>${esc(L('URL (khusus OpenAI-compatible)', 'URL (OpenAI-compatible only)'))}</label><input class="inp" name="url" value="${esc(c.url)}"></div>
        <label class="row small" style="gap:6px"><input type="checkbox" name="remember" ${c.remember ? 'checked' : ''}> ${esc(L('Ingat kunci di perangkat ini', 'Remember the key on this device'))}</label>
        <label class="row small" style="gap:6px;align-items:flex-start"><input type="checkbox" name="agreed" ${c.agreed ? 'checked' : ''}> ${esc(L('Saya paham judul, abstrak, dan kriteria dikirim langsung dari browser ke penyedia yang dipilih. Saran AI tidak pernah menjadi suara; keputusan tetap di tangan reviewer.', 'I understand titles, abstracts and criteria are sent from my browser to the chosen provider. AI suggestions are never votes; reviewers decide.'))}</label>
        <button class="btn sm mt">${esc(L('Simpan', 'Save'))}</button> <span class="small muted">${esc(L('Kunci yang sama dipakai di ARsitu Q.', 'The same key is used in ARsitu Q.'))}</span></form></details>`;
    $('#aiF', el).onsubmit = (e) => { e.preventDefault(); const fd = new FormData(e.target); MetaAI.save({ provider: fd.get('provider'), model: fd.get('model'), key: fd.get('key'), url: fd.get('url'), remember: !!fd.get('remember'), agreed: !!fd.get('agreed') }); UI.toast(L('Disimpan', 'Saved'), 'ok'); };
  }
  async function storeCard(el) {
    const p = S.project;
    if (p.local) {
      el.innerHTML = `<p class="small muted" style="margin-top:0">${esc(L('Review ini tersimpan di browser ini saja. Menghapus data browser akan menghapus review. Unduh cadangan secara berkala; cadangan dapat dipulihkan di browser lain.', 'This review lives in this browser only. Clearing browser data deletes it. Download backups regularly; a backup can be restored in another browser.'))}</p>
        <div class="row wrap" style="gap:8px"><button class="btn line" id="bk">${I('dl')} ${esc(L('Unduh cadangan (.json)', 'Download backup (.json)'))}</button><button class="btn line" id="rn">${I('edit')} ${esc(L('Ganti nama', 'Rename'))}</button></div>
        <div class="danger-zone mt"><button class="btn danger line" id="del">${I('trash')} ${esc(L('Hapus review lokal', 'Delete local review'))}</button></div>`;
      $('#bk', el).onclick = async () => { const b = await Backend.backupLocal(p); UI.download(fileName('json').replace('.json', '_backup_' + new Date().toISOString().slice(0, 10) + '.json'), new Blob([JSON.stringify(b)], { type: 'application/json' })); };
      $('#rn', el).onclick = async () => { const n = await UI.prompt(L('Ganti nama', 'Rename'), L('Nama review', 'Review name'), p.name); if (n) { Backend.renameLocal(p.id, { name: n }); p.name = n; workspace('pengaturan'); } };
      $('#del', el).onclick = async () => { const t = await UI.prompt(L('Hapus review', 'Delete review'), L('Ketik nama review untuk konfirmasi: ', 'Type the review name to confirm: ') + p.name, '', { ok: L('Hapus', 'Delete') }); if (t === null) return; if (t !== p.name) { UI.toast(L('Nama tidak cocok', 'The name does not match'), 'bad'); return; } await Backend.removeLocal(p.id); closeProject(); go('#/'); };
      return;
    }
    const owner = p.role === 'owner';
    let info = null; if (p.connector) { try { info = await Backend.open(p).then(b => b.call('info')); } catch (e) { info = { error: e.message }; } }
    el.innerHTML = `<p class="small muted" style="margin-top:0">${esc(L('Referensi, keputusan skrining, berkas full-text, ekstraksi, dan risiko bias disimpan di Google Spreadsheet & folder Drive milik pemilik review melalui Konektor Data. Server ARsitu tidak menerima data tersebut.', 'References, screening decisions, full texts, extraction and risk of bias live in the review owner\'s Google Sheet & Drive folder through the Data Connector. The ARsitu server never receives them.'))}</p>
      ${p.connector ? `<div class="conn-ok">${info && !info.error ? `${I('check')} <b>${esc(L('Terhubung', 'Connected'))}</b> · ${esc(L('versi konektor ', 'connector version ')) + esc(info.version || '')}` : `<span class="err" style="display:inline-block">${esc(ARSITU.errText(new Error(info && info.error || 'CONNECTOR')))}</span>`}</div>
        ${info && info.sheetUrl ? `<div class="row wrap mt" style="gap:8px"><a class="btn sm line" target="_blank" rel="noopener" href="${esc(info.sheetUrl)}">${I('table')} ${esc(L('Buka spreadsheet', 'Open the spreadsheet'))}</a><a class="btn sm line" target="_blank" rel="noopener" href="${esc(info.folderUrl)}">${I('folder')} ${esc(L('Folder full-text', 'Full-text folder'))}</a></div>` : ''}
        ${owner && info && info.scriptId && ARSITU.googleAvailable() ? `<div class="row wrap mt" style="gap:8px"><span class="small muted" id="cVer"></span><button class="btn sm line" id="cUpd">${I('refresh')} ${esc(L('Perbarui kode konektor', 'Update connector code'))}</button></div>` : ''}
        ${owner ? `<details class="mt"><summary class="small" style="cursor:pointer;font-weight:650">${esc(L('Ganti / hubungkan ulang konektor', 'Change / reconnect the connector'))}</summary><div id="wiz"></div></details>` : ''}`
        : owner ? '<div id="wiz"></div>' : `<p class="muted">${esc(L('Pemilik belum memasang Konektor Data.', 'The owner has not installed the Data Connector yet.'))}</p>`}
      ${owner ? `<div class="mt"><form id="pjF" class="row wrap" style="gap:8px;align-items:flex-end"><div class="field grow" style="margin:0;min-width:200px"><label>${esc(L('Nama review', 'Review name'))}</label><input class="inp" name="name" value="${esc(p.name)}" required></div><button class="btn sm line">${esc(L('Simpan nama', 'Save name'))}</button></form></div>
        <div class="danger-zone mt"><button class="btn danger line" id="del">${I('trash')} ${esc(L('Hapus review dari ARsitu', 'Remove review from ARsitu'))}</button><div class="help">${esc(L('Spreadsheet dan folder di Drive Anda tidak ikut terhapus.', 'The spreadsheet and folder in your Drive are not deleted.'))}</div></div>` : ''}`;
    const wz = $('#wiz', el); if (wz) MetaInstaller.wizard(wz, p, async (url) => {
      const be = Backend.open(Object.assign({}, p, { connector: url }));
      await (await be).call('bind');
      const r = await ARSITU.post({ a: 'projectUpdate', session: true, id: p.id, connector: url });
      Object.assign(p, r.project, { role: 'owner' }); closeProject(); await openProject(p.id); workspace('pengaturan');
    });
    const cu = $('#cUpd', el);
    if (cu) {
      fetch('../server/KonektorMeta.gs').then(r => r.text()).then(t => { const m = /KONEKTOR_VERSION = '([^']+)'/.exec(t), latest = m && m[1], v = $('#cVer', el); if (v && latest) v.innerHTML = latest === info.version ? esc(L('Versi terbaru.', 'Up to date.')) : `<span class="chip warn">${esc(L('Pembaruan tersedia: ', 'Update available: ') + latest)}</span>`; }).catch(() => {});
      cu.onclick = async () => { cu.disabled = true; try { await MetaInstaller.update(info.scriptId); UI.toast(L('Konektor diperbarui', 'Connector updated'), 'ok'); storeCard(el); } catch (e) { cu.disabled = false; if (!/POPUP_CLOSED/.test(e.message)) UI.toast(ARSITU.errText(e), 'bad'); } };
    }
    const pf = $('#pjF', el); if (pf) pf.onsubmit = async e => { e.preventDefault(); try { const r = await ARSITU.post({ a: 'projectUpdate', session: true, id: p.id, name: new FormData(pf).get('name') }); Object.assign(p, r.project, { role: 'owner' }); UI.toast(L('Disimpan', 'Saved'), 'ok'); workspace('pengaturan'); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } };
    const dl = $('#del', el); if (dl) dl.onclick = async () => {
      const t = await UI.prompt(L('Hapus review', 'Delete review'), L('Ketik nama review untuk konfirmasi: ', 'Type the review name to confirm: ') + p.name, '', { ok: L('Hapus', 'Delete') });
      if (t === null) return; if (t !== p.name) { UI.toast(L('Nama tidak cocok', 'The name does not match'), 'bad'); return; }
      try { await ARSITU.post({ a: 'projectDelete', session: true, id: p.id }); closeProject(); go('#/'); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); }
    };
  }

  // ---------------------------------------------------------------- extraction and risk-of-bias data (loaded on demand)
  async function extractions(force) { if (!S.ext || force) S.ext = (await S.be.call('extractions')).items; return S.ext; }
  async function robs(force) { if (!S.robs || force) S.robs = (await S.be.call('robs')).items; return S.robs; }
  // final extraction entry of a study: consensus, else the single "done" entry, else any entry
  function finalEntry(list, id) {
    const e = list.filter(x => x.id === id);
    return e.find(x => x.who === '_konsensus') || e.filter(x => x.status === 'done').sort((a, b) => String(b.at).localeCompare(String(a.at)))[0] || e.sort((a, b) => String(b.at).localeCompare(String(a.at)))[0] || null;
  }
  function labels() { return MetaRefs.labels(refList().filter(r => r.tahap !== 'duplicate')); }

  function boot() {
    document.documentElement.lang = ARSITU.lang();
    appbar();
    window.addEventListener('hashchange', route);
    ARSITU.on('session', () => appbar());
    if (ARSITU.signedIn() && ARSITU.enabled()) ARSITU.refresh().then(() => appbar()).catch(() => {});
    route();
  }
  return { boot, route, go, S, can, cfg, saveCfg, refList, loadRefs, refreshState, counts, isLocal, dec, me, decLabel, shortAuthors, fileName, pickFile, extractions, robs, finalEntry, labels, STAGE, STAGE_CHIP, ROLE, workspace, upgradeBox };
})();
