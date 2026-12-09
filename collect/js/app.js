/*
 * ARsitu Collect: application shell and screens.
 * Routes: #/ projects · #/p/<id>/<tab> project workspace · #/p/<id>/edit/<formId|new> form builder
 *         #/p/<id>/isi/<formId> fill in (team) · #/f/<id>/<formId> public link · #/antrean offline queue
 * Copyright (c) 2026 Anom Harjana & Rita Primayuni (ARsitu).
 */
const App = (() => {
  const S = { projects: null, limits: null, project: null, forms: null, formsInfo: null, members: null, tasks: null, resp: {}, dash: {}, dataUi: { mode: 'label', q: '', page: 0, form: '' } };
  const ROLE = () => ({ owner: L('Koordinator', 'Coordinator'), manager: L('Manajer data', 'Data manager'), enumerator: 'Enumerator', viewer: L('Pengamat', 'Observer') });
  const ROLE_HELP = () => ({ owner: L('pemilik proyek, semua akses', 'project owner, full access'), manager: L('kelola formulir, data, tugas', 'manage forms, data, tasks'), enumerator: L('isi formulir, lihat data sendiri, perbarui tugasnya', 'fill in forms, see own data, update own tasks'), viewer: L('lihat dasbor & data', 'view dashboards & data') });
  const STATUS = () => [['todo', L('Belum', 'To do')], ['doing', L('Dikerjakan', 'In progress')], ['review', L('Ditinjau', 'Review')], ['done', L('Selesai', 'Done')]];
  const can = (what) => { const r = S.project && S.project.role; return { manageForms: r === 'owner' || r === 'manager', data: r !== 'enumerator', editData: r === 'owner' || r === 'manager', tasks: r === 'owner' || r === 'manager', owner: r === 'owner' }[what]; };
  const app = () => $('#app');
  const go = (h) => { if (location.hash === h) route(); else location.hash = h; };

  // ---------------------------------------------------------------- shell
  function appbar() {
    const s = ARSITU.session(), bar = $('#appbar');
    bar.innerHTML = `<a class="ab-brand" href="#/" aria-label="ARsitu Collect"><span class="ab-tile"><img src="../assets/img/logo-lambang.png" alt=""></span><span class="ab-name"><b>AR</b><span>situ</span> <i>Collect</i></span></a>
      <span id="abSwitch"></span><span class="grow"></span>
      <button class="ab-q hidden" id="abQueue" title="${esc(L('Antrean offline', 'Offline queue'))}">${I('sync')}<span id="abQn">0</span></button>
      <div class="ab-lang"><button data-l="id" class="${ARSITU.lang() === 'id' ? 'on' : ''}">ID</button><button data-l="en" class="${ARSITU.lang() === 'en' ? 'on' : ''}">EN</button></div>
      <span id="abAcct"></span>`;
    $('#abSwitch').appendChild(ARSITU.moduleMenu('collect'));
    $$('[data-l]', bar).forEach(b => b.onclick = () => { ARSITU.setLang(b.dataset.l); appbar(); route(); });
    $('#abQueue').onclick = () => go('#/antrean');
    const host = $('#abAcct');
    if (s) {
      const b = document.createElement('button'); b.className = 'ab-acct'; b.title = s.email; b.appendChild(ARSITU.avatar(s, 30));
      b.onclick = () => {
        const sh = UI.sheet(`<div class="row" style="gap:12px"><span id="shAv"></span><div class="grow"><b>${esc(s.name || s.email)}</b><div class="small muted">${esc(s.email)}</div><div class="mt">${ARSITU.active('collect') ? `<span class="chip ok">Collect Premium · ${esc(L('sampai ', 'until ')) + esc(fmt.date(ARSITU.until('collect')))}</span>` : `<span class="chip gray">${esc(L('Paket Gratis', 'Free plan'))}</span>`}</div></div></div>
          <div class="list mt2"><a class="li" href="../#/akun">${I('user')}<div class="grow">${esc(L('Area Member (langganan, pembayaran)', 'Member Area (plans, payments)'))}</div>${I('chev', 'chev')}</a>
          <a class="li" href="#/antrean">${I('sync')}<div class="grow">${esc(L('Antrean offline', 'Offline queue'))}</div>${I('chev', 'chev')}</a>
          <button class="li" id="shOut" style="width:100%;text-align:left">${I('out')}<div class="grow">${esc(L('Keluar', 'Sign out'))}</div></button></div>`, { title: L('Akun', 'Account') });
        $('#shAv', sh).appendChild(ARSITU.avatar(s, 46));
        $$('a', sh).forEach(a => a.addEventListener('click', () => sh.remove()));
        $('#shOut', sh).onclick = () => { sh.remove(); ARSITU.logout(); S.projects = null; S.project = null; appbar(); go('#/'); };
      };
      host.appendChild(b);
    } else {
      const b = document.createElement('button'); b.className = 'btn sm'; b.style.background = '#fff'; b.style.color = 'var(--pri)'; b.textContent = L('Masuk', 'Sign in');
      b.onclick = login; host.appendChild(b);
    }
    queueBadge();
  }
  async function queueBadge() { const n = await API.queueCount(); const q = $('#abQueue'); if (!q) return; q.classList.toggle('hidden', !n); $('#abQn').textContent = n; }
  API.onChange(queueBadge);
  function login() { return ARSITU.loginDialog({ why: L('Masuk untuk membuat proyek, mengisi formulir tim, dan memantau data.', 'Sign in to create projects, fill in team forms and monitor data.') }).then(ok => { if (ok) { S.projects = null; appbar(); route(); } return ok; }); }
  function upgradeBox(what) {
    return `<div class="promo"><div class="grow"><b>${esc(what)}</b><div class="small">${esc(L('Upgrade ARsitu Collect untuk menambah proyek, formulir, dan anggota.', 'Upgrade ARsitu Collect for more projects, forms and members.'))}</div></div><a class="btn sm gold" href="../#harga">${esc(L('Lihat paket', 'See plans'))}</a></div>`;
  }

  // ---------------------------------------------------------------- router
  async function route() {
    Dashboard.destroy();
    document.body.classList.remove('filling');
    const h = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    window.scrollTo(0, 0);
    try {
      if (h[0] === 'f') return publicFill(h[1], h[2]);
      if (h[0] === 'antrean') return queuePage();
      if (!ARSITU.enabled()) return notConfigured();
      if (!ARSITU.signedIn()) return welcome();
      if (h[0] === 'p' && h[1]) {
        await loadProject(h[1]);
        if (!S.project) { app().innerHTML = UI.topbar(L('Proyek', 'Project')) + `<div class="wrap mt">${UI.empty(L('Proyek tidak ditemukan atau Anda bukan anggotanya.', 'Project not found, or you are not a member.'), 'folder')}</div>`; bindBack('#/'); return; }
        if (h[2] === 'edit') return builder(h[3]);
        if (h[2] === 'isi') return fill(h[3]);
        return workspace(h[2]);
      }
      return home();
    } catch (e) { app().innerHTML = `<div class="wrap mt">${UI.empty(ARSITU.errText(e), 'help')}<div class="center"><button class="btn" onclick="location.reload()">${esc(L('Muat ulang', 'Reload'))}</button></div></div>`; }
  }
  function bindBack(to) { const b = $('[data-back]', app()); if (b) b.onclick = () => (to ? go(to) : history.back()); }

  // ---------------------------------------------------------------- screens without a project
  function notConfigured() {
    app().innerHTML = `<div class="wrap narrow mt2"><div class="card"><h2>ARsitu Collect</h2><p class="muted">${esc(L('Server ARsitu belum diatur di config.js (serverUrl). Lihat PEDOMAN-SERVER.md.', 'The ARsitu server is not set in config.js (serverUrl). See PEDOMAN-SERVER.md.'))}</p></div></div>`;
  }
  function welcome() {
    app().innerHTML = `<div class="wrap narrow mt2"><div class="hero-c"><img src="../assets/img/logo-bertumpuk.png" alt="ARsitu" style="height:120px"><h1>ARsitu Collect</h1>
      <p class="muted">${esc(L('Buat formulir, kumpulkan data di lapangan (juga offline), pantau di dasbor, dan kelola tugas tim dalam papan Kanban. Data tersimpan di Google Drive pemilik proyek.', 'Build forms, collect data in the field (offline too), monitor dashboards and manage team tasks on a Kanban board. Data is stored in the project owner\'s Google Drive.'))}</p>
      <div class="row" style="justify-content:center;flex-wrap:wrap"><button class="btn lg" id="wIn">${esc(L('Masuk / Daftar', 'Sign in / Register'))}</button><a class="btn line lg" href="../#harga">${esc(L('Lihat paket', 'See plans'))}</a></div></div>
      <div class="feat-grid mt2">${[['build', L('Form builder', 'Form builder'), L('20+ jenis pertanyaan, skip logic, kolom hitung, validasi', '20+ question types, skip logic, calculations, validation')], ['wifi0', L('Offline', 'Offline'), L('Isi tanpa sinyal, terkirim otomatis saat online', 'Fill in without signal, sent automatically when online')], ['chart', L('Dasbor', 'Dashboards'), L('Grafik per pertanyaan, peta GPS, progres enumerator', 'Charts per question, GPS map, enumerator progress')], ['kanban', 'Kanban', L('Tugas tim dengan PIC, tenggat, target', 'Team tasks with owners, due dates, targets')]].map(f => `<div class="feat">${I(f[0])}<b>${esc(f[1])}</b><span class="small muted">${esc(f[2])}</span></div>`).join('')}</div></div>`;
    $('#wIn').onclick = login;
    const tc = ARSITU.tutorialCard && ARSITU.tutorialCard('collect'), fg = $('.feat-grid', app()); if (tc && fg) fg.parentNode.insertBefore(tc, fg);
  }
  async function home() {
    app().innerHTML = UI.topbar(L('Proyek saya', 'My projects'), { noBack: true }) + `<div class="wrap mt" id="hBody">${UI.loader()}</div>`;
    const j = await API.projects();
    S.projects = j.projects || []; S.limits = j.limits;
    const lim = j.limits || {}, own = S.projects.filter(p => p.role === 'owner').length, full = own >= (lim.projects || 1);
    const body = $('#hBody');
    body.innerHTML = `${j._offline ? `<div class="chip warn mb">${esc(L('Offline: menampilkan data tersimpan ', 'Offline: showing saved data from ')) + esc(fmt.dt(j._offline))}</div>` : ''}
      <div class="row wrap" style="justify-content:space-between;margin-bottom:12px"><div class="small muted">${esc(lim.premium ? L('ARsitu Collect Premium', 'ARsitu Collect Premium') : L('Paket Gratis', 'Free plan'))} · ${esc(L('proyek milik Anda: ', 'your projects: '))}${own}/${lim.projects || 1} · ${esc(L('formulir/proyek: ', 'forms/project: '))}${lim.forms || 1} · ${esc(L('anggota/proyek: ', 'members/project: '))}${lim.members || 50}</div>
      <button class="btn" id="hNew" ${full ? 'disabled' : ''}>${I('plus')} ${esc(L('Proyek baru', 'New project'))}</button></div>
      ${full && !lim.premium ? upgradeBox(L('Batas proyek paket Gratis tercapai', 'Free plan project limit reached')) : ''}
      <div class="pj-grid mt">${S.projects.map(p => `<div class="pj-card" data-id="${esc(p.id)}" style="--pc:${p.role === 'owner' ? '#0E8C86' : p.role === 'enumerator' ? '#B8842F' : '#0B4F52'}" tabindex="0" role="button">
          <div class="row"><b class="grow">${esc(p.name)}</b><span class="chip ${p.role === 'owner' ? 'ok' : 'gray'}">${esc(ROLE()[p.role] || p.role)}</span></div>
          ${p.description ? `<div class="small muted">${esc(p.description)}</div>` : ''}
          <div class="row small muted">${I('users')} ${p.members || 1} · ${p.connector ? `<span>${I('check')} ${esc(L('terhubung', 'connected'))}</span>` : `<span style="color:var(--warn)">${esc(L('konektor belum diatur', 'connector not set'))}</span>`}</div></div>`).join('') || UI.empty(L('Belum ada proyek. Buat proyek baru, atau minta koordinator menambahkan email Anda.', 'No projects yet. Create one, or ask a coordinator to add your email.'), 'folder')}</div>`;
    $$('.pj-card', body).forEach(c => { c.onclick = () => go('#/p/' + c.dataset.id); c.onkeydown = e => { if (e.key === 'Enter') c.click(); }; });
    const tc = ARSITU.tutorialCard && ARSITU.tutorialCard('collect'); if (tc) body.insertBefore(tc, body.firstChild);
    $('#hNew').onclick = async () => {
      const name = await UI.prompt(L('Proyek baru', 'New project'), L('Nama proyek', 'Project name'), '', { ok: L('Buat proyek', 'Create project') });
      if (!name) return;
      try { const r = await API.central('projectCreate', { name }); UI.toast(L('Proyek dibuat. Hubungkan penyimpanan datanya.', 'Project created. Now connect its data storage.'), 'ok'); S.projects = null; go('#/p/' + r.project.id + '/pengaturan'); }
      catch (e) { UI.toast(ARSITU.errText(e), 'bad'); }
    };
  }

  // ---------------------------------------------------------------- project workspace
  async function loadProject(id) {
    if (!S.projects || !S.projects.some(p => p.id === id)) { const j = await API.projects(); S.projects = j.projects || []; S.limits = j.limits; }
    const p = S.projects.find(x => x.id === id) || null;
    if (!S.project || S.project.id !== id) { S.forms = null; S.formsInfo = null; S.members = null; S.tasks = null; S.resp = {}; S.dash = {}; S.dataUi = { mode: 'label', q: '', page: 0, form: '' }; }
    S.project = p;
  }
  function tabsFor(role) {
    const all = [['ringkasan', L('Dasbor', 'Dashboard'), 'chart'], ['formulir', L('Formulir', 'Forms'), 'clip'], ['data', 'Data', 'table'], ['tugas', L('Tugas', 'Tasks'), 'kanban'], ['tim', L('Tim', 'Team'), 'users'], ['pengaturan', L('Pengaturan', 'Settings'), 'gear']];
    const hide = { enumerator: ['ringkasan', 'data', 'tim', 'pengaturan'], viewer: ['formulir', 'pengaturan'] }[role] || [];
    return all.filter(t => hide.indexOf(t[0]) < 0);
  }
  async function workspace(tab) {
    const p = S.project, tabs = tabsFor(p.role);
    if (!tab || !tabs.some(t => t[0] === tab)) tab = !p.connector && p.role === 'owner' ? 'pengaturan' : tabs[0][0];
    app().innerHTML = UI.topbar(p.name, { right: `<span class="chip" style="background:rgba(255,255,255,.18);color:#fff">${esc(ROLE()[p.role] || p.role)}</span>` }) +
      `<div class="ptabs" role="tablist"><div class="wrap">${tabs.map(t => `<a role="tab" href="#/p/${esc(p.id)}/${t[0]}" class="${t[0] === tab ? 'on' : ''}">${I(t[2])}<span>${esc(t[1])}</span></a>`).join('')}</div></div><div class="wrap mt" id="pBody">${UI.loader()}</div>`;
    bindBack('#/');
    try { const on = document.querySelector('.ptabs a.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { /* ignore */ }
    const body = $('#pBody');
    if (!p.connector && tab !== 'pengaturan' && tab !== 'tim') {
      body.innerHTML = p.role === 'owner' ? `<div class="card">${esc(L('Hubungkan dulu penyimpanan data proyek (Konektor Data).', 'Connect the project data storage (Data Connector) first.'))} <a href="#/p/${esc(p.id)}/pengaturan">${esc(L('Buka Pengaturan', 'Open Settings'))}</a></div>`
        : UI.empty(L('Koordinator proyek belum menghubungkan penyimpanan data. Coba lagi nanti.', 'The project coordinator has not connected the data storage yet. Try again later.'), 'lock');
      return;
    }
    try {
      if (tab === 'ringkasan') await tabDashboard(body);
      else if (tab === 'formulir') await tabForms(body);
      else if (tab === 'data') await tabData(body);
      else if (tab === 'tugas') await tabTasks(body);
      else if (tab === 'tim') await tabTeam(body);
      else await tabSettings(body);
    } catch (e) { body.innerHTML = `<div class="card"><p class="err">${esc(ARSITU.errText(e))}</p>${/NOT_BOUND|CENTRAL|connector|Konektor/i.test(e.message) && p.role === 'owner' ? `<a class="btn sm" href="#/p/${esc(p.id)}/pengaturan">${esc(L('Periksa konektor', 'Check the connector'))}</a>` : ''}</div>`; }
  }
  async function getForms(force) {
    if (!S.forms || force) { const j = await API.forms(S.project); S.forms = j.forms || []; S.formLimits = j.limits; S.formsOffline = j._offline; }
    return S.forms;
  }
  async function getResponses(formId, force) {
    const c = S.resp[formId];
    if (c && !force && Date.now() - c.t < 120000) return c.rows;
    const j = await API.conn(S.project, 'responses', { formId });
    S.resp[formId] = { rows: j.rows || [], t: Date.now() };
    return S.resp[formId].rows;
  }
  function formPicker(forms, cur, id) { return `<select class="inp" id="${id}" style="max-width:420px">${forms.map(f => `<option value="${esc(f.id)}" ${f.id === cur ? 'selected' : ''}>${esc(f.judul)}${f.status !== 'aktif' ? ' (' + esc(f.status) + ')' : ''}</option>`).join('')}</select>`; }

  // dashboard
  async function tabDashboard(body) {
    const forms = await getForms();
    if (!forms.length) { body.innerHTML = UI.empty(L('Belum ada formulir. Buat formulir di tab Formulir.', 'No forms yet. Create one in the Forms tab.'), 'chart'); return; }
    const fid = S.dataUi.form && forms.some(f => f.id === S.dataUi.form) ? S.dataUi.form : forms[0].id; S.dataUi.form = fid;
    body.innerHTML = `<div class="row wrap" style="gap:10px">${formPicker(forms, fid, 'dfSel')}<span class="small muted" id="dfInfo"></span></div><div id="dfBody" class="mt">${UI.loader(L('Memuat respons', 'Loading responses'))}</div>`;
    $('#dfSel', body).onchange = e => { S.dataUi.form = e.target.value; tabDashboard(body); };
    const form = forms.find(f => f.id === fid), rows = await getResponses(fid);
    S.dash[fid] = S.dash[fid] || {};
    Dashboard.render($('#dfBody', body), form, rows, { state: S.dash[fid], onReload: async () => { await getResponses(fid, true); tabDashboard(body); } });
  }

  // forms
  async function tabForms(body) {
    const forms = await getForms(true).catch(async e => { if (e.message === 'NETWORK' && S.forms) return S.forms; throw e; });
    let info = {};
    try { const j = await API.conn(S.project, 'summary'); (j.forms || []).forEach(f => { info[f.id] = f; }); } catch (e) { /* offline: no counts */ }
    const lim = S.formLimits || {}, full = can('manageForms') && forms.length >= (lim.forms || 1);
    const pub = S.project.publicFill;
    body.innerHTML = `${S.formsOffline ? `<div class="chip warn">${esc(L('Offline: memakai formulir yang tersimpan di perangkat', 'Offline: using forms saved on this device'))}</div>` : ''}
      ${can('manageForms') ? `<div class="row wrap" style="justify-content:space-between"><div class="small muted">${forms.length}/${lim.forms || 1} ${esc(L('formulir', 'forms'))}${lim.premium ? '' : ' · ' + esc(L('paket Gratis', 'Free plan'))}</div><button class="btn" id="fNew" ${full ? 'disabled' : ''}>${I('plus')} ${esc(L('Formulir baru', 'New form'))}</button></div>${full && !lim.premium ? upgradeBox(L('Batas formulir paket Gratis tercapai', 'Free plan form limit reached')) : ''}` : `<p class="small muted">${esc(L('Formulir aktif di proyek ini. Formulir tersimpan di perangkat, jadi bisa diisi tanpa sinyal.', 'Active forms in this project. They are saved on this device, so you can fill them in without signal.'))}</p>`}
      <div class="list mt">${forms.map(f => { const n = info[f.id] ? info[f.id].total : null; return `<div class="li form-li">
        <div class="grow"><b>${esc(f.judul)}</b><div class="small muted">${esc(L('versi ', 'version ')) + f.versi} · ${(f.pertanyaan || []).filter(q => !Engine.NON_INPUT[q.tipe]).length} ${esc(L('pertanyaan', 'questions'))}${n !== null ? ' · ' + fmt.n(n) + ' ' + esc(S.project.role === 'enumerator' ? L('respons saya', 'my responses') : L('respons', 'responses')) : ''}</div>
          <div class="row mt" style="gap:6px;flex-wrap:wrap"><span class="chip ${f.status === 'aktif' ? 'ok' : f.status === 'ditutup' ? 'bad' : 'gray'}">${esc({ aktif: L('aktif', 'active'), draft: 'draft', ditutup: L('ditutup', 'closed') }[f.status] || f.status)}</span>${f.publik ? `<span class="chip ${pub ? 'info' : 'gray'}">${I('globe')} ${esc(pub ? L('publik', 'public') : L('publik (nonaktif di proyek)', 'public (off for project)'))}</span>` : ''}</div></div>
        <div class="row form-act" style="gap:6px;flex-wrap:wrap">
          ${f.status === 'aktif' && S.project.role !== 'viewer' ? `<a class="btn sm" href="#/p/${esc(S.project.id)}/isi/${esc(f.id)}">${I('edit')} ${esc(L('Isi', 'Fill in'))}</a>` : ''}
          ${can('manageForms') ? `<a class="btn sm line" href="#/p/${esc(S.project.id)}/edit/${esc(f.id)}">${I('build')} ${esc(L('Ubah', 'Edit'))}</a>` : ''}
          ${f.publik && pub && f.status === 'aktif' ? `<button class="btn sm line" data-share="${esc(f.id)}">${I('share')} ${esc(L('Bagikan', 'Share'))}</button>` : ''}
          ${can('manageForms') ? `<button class="ibtn" data-del="${esc(f.id)}" title="${esc(L('Arsipkan', 'Archive'))}">${I('archive')}</button>` : ''}
        </div></div>`; }).join('') || UI.empty(can('manageForms') ? L('Belum ada formulir. Buat formulir baru atau pakai templat.', 'No forms yet. Create one or use a template.') : L('Belum ada formulir aktif.', 'No active forms yet.'), 'clip')}</div>`;
    const nb = $('#fNew', body); if (nb) nb.onclick = () => go('#/p/' + S.project.id + '/edit/new');
    $$('[data-share]', body).forEach(b => b.onclick = () => shareForm(forms.find(f => f.id === b.dataset.share)));
    $$('[data-del]', body).forEach(b => b.onclick = async () => {
      if (!(await UI.confirm(L('Arsipkan formulir ini? Jawabannya tetap tersimpan di spreadsheet.', 'Archive this form? Its answers stay in the spreadsheet.'), L('Arsipkan', 'Archive'), true))) return;
      try { await API.conn(S.project, 'formDelete', { id: b.dataset.del }); S.forms = null; UI.toast(L('Formulir diarsipkan', 'Form archived'), 'ok'); tabForms(body); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); }
    });
  }
  async function shareForm(f) {
    const url = ARSITU.base + 'collect/#/f/' + S.project.id + '/' + f.id;
    const s = UI.sheet(`<p class="small muted" style="margin-top:0">${esc(L('Siapa pun yang membuka tautan ini dapat mengisi tanpa login.', 'Anyone with this link can answer without signing in.'))}</p>
      <div class="row"><input class="inp grow" readonly value="${esc(url)}"><button class="btn" id="sCopy">${I('copy')}</button></div>
      <div class="qr-box mt" id="sQr"></div>
      <div class="row mt" style="flex-wrap:wrap"><a class="btn line" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(f.judul + ': ' + url)}">${I('wa')} WhatsApp</a><a class="btn line" target="_blank" rel="noopener" href="${esc(url)}">${I('eye')} ${esc(L('Buka', 'Open'))}</a><button class="btn line" id="sDl">${I('dl')} ${esc(L('Unduh QR', 'Download QR'))}</button></div>`, { title: L('Bagikan formulir', 'Share the form') });
    $('#sCopy', s).onclick = () => UI.copy(url);
    try { await Lib.qr(); new QRCode($('#sQr', s), { text: url, width: 200, height: 200, colorDark: '#0B2A2C', colorLight: '#ffffff' }); } catch (e) { $('#sQr', s).textContent = e.message; }
    $('#sDl', s).onclick = () => { const c = $('#sQr canvas', s) || $('#sQr img', s); if (!c) return; const a = document.createElement('a'); a.href = c.toDataURL ? c.toDataURL('image/png') : c.src; a.download = 'QR_' + f.judul.replace(/\W+/g, '_') + '.png'; a.click(); };
  }

  // data
  async function tabData(body) {
    const forms = await getForms();
    if (!forms.length) { body.innerHTML = UI.empty(L('Belum ada formulir.', 'No forms yet.'), 'table'); return; }
    const U = S.dataUi; if (!U.form || !forms.some(f => f.id === U.form)) U.form = forms[0].id;
    const form = forms.find(f => f.id === U.form);
    body.innerHTML = `<div class="row wrap" style="gap:10px">${formPicker(forms, U.form, 'tSel')}<span class="grow"></span>
        <div class="seg sm" style="flex:none"><button data-m="label" class="${U.mode === 'label' ? 'on' : ''}">${esc(L('Label', 'Labels'))}</button><button data-m="code" class="${U.mode === 'code' ? 'on' : ''}">${esc(L('Kode', 'Codes'))}</button></div>
        <button class="btn sm line" id="tRe">${I('refresh')}</button></div>
      <div class="row wrap mt" style="gap:8px"><input class="inp" id="tQ" placeholder="${esc(L('Cari', 'Search'))}" value="${esc(U.q)}" style="max-width:260px">
        <span class="grow"></span>
        <button class="btn sm line" data-x="csv">CSV</button><button class="btn sm line" data-x="csv-label">CSV (label)</button><button class="btn sm line" data-x="xlsx">Excel</button>
        <button class="btn sm" id="tStats">${I('stats')} ${esc(L('Analisis di Stats', 'Analyse in Stats'))}</button><button class="btn sm gold" id="tQ2">${I('quote')} ${esc(L('Teks ke Q', 'Text to Q'))}</button></div>
      <div id="tBody" class="mt">${UI.loader(L('Memuat respons', 'Loading responses'))}</div>`;
    $('#tSel', body).onchange = e => { U.form = e.target.value; U.page = 0; tabData(body); };
    $$('[data-m]', body).forEach(b => b.onclick = () => { U.mode = b.dataset.m; tabData(body); });
    $('#tRe', body).onclick = async () => { await getResponses(U.form, true); tabData(body); };
    const rows = await getResponses(U.form);
    $$('[data-x]', body).forEach(b => b.onclick = () => Data.exportFile(form, rows, b.dataset.x).then(() => ARSITU.log('export', form.judul + ' ' + b.dataset.x, 'collect')).catch(e => UI.toast(e.message, 'bad')));
    $('#tStats', body).onclick = () => Data.toStats(form, rows);
    $('#tQ2', body).onclick = () => Data.toQ(form, rows);
    const draw = () => {
      const cols = Data.columns(form), q = U.q.toLowerCase();
      const list = rows.filter(r => !q || Object.values(r).some(v => String(v).toLowerCase().indexOf(q) >= 0)).slice().reverse();
      const per = 50, pages = Math.max(1, Math.ceil(list.length / per)); if (U.page >= pages) U.page = pages - 1;
      const pageRows = list.slice(U.page * per, U.page * per + per);
      const cell = (c, r) => { const v = r[c.key]; if (c.q.tipe === 'foto' || c.q.tipe === 'tandatangan') return v ? `<a href="${esc(v)}" target="_blank" rel="noopener">${I('eye')}</a>` : ''; const t = U.mode === 'label' ? Data.label(c, v) : v; return esc(String(t === undefined ? '' : t).slice(0, 80)); };
      $('#tBody', body).innerHTML = `<div class="small muted">${fmt.n(list.length)} ${esc(L('respons', 'responses'))}${q ? ' (' + esc(L('tersaring', 'filtered')) + ')' : ''}</div>
        <div class="tbl-wrap mt"><table class="tbl data-tbl"><thead><tr><th>${esc(L('Dikirim', 'Submitted'))}</th><th>Enumerator</th>${cols.map(c => `<th title="${esc(c.label)}">${esc(U.mode === 'label' ? c.label.slice(0, 40) : c.key)}</th>`).join('')}</tr></thead>
        <tbody>${pageRows.map(r => `<tr data-u="${esc(r._uuid)}" tabindex="0"><td>${esc(fmt.dt(r._dikirim))}${r._status === 'tidak_memenuhi' ? ` <span class="chip warn">${esc(L('tdk memenuhi', 'not eligible'))}</span>` : ''}</td><td>${esc(r._enumerator || L('(publik)', '(public)'))}</td>${cols.map(c => `<td>${cell(c, r)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${cols.length + 2}" class="muted">${esc(L('Belum ada respons.', 'No responses yet.'))}</td></tr>`}</tbody></table></div>
        ${pages > 1 ? `<div class="row mt" style="justify-content:center"><button class="btn sm line" id="pgP" ${U.page ? '' : 'disabled'}>${I('back')}</button><span class="small">${U.page + 1} / ${pages}</span><button class="btn sm line" id="pgN" ${U.page < pages - 1 ? '' : 'disabled'}>${I('chev')}</button></div>` : ''}`;
      const pp = $('#pgP', body), pn = $('#pgN', body);
      if (pp) pp.onclick = () => { U.page--; draw(); }; if (pn) pn.onclick = () => { U.page++; draw(); };
      $$('tr[data-u]', body).forEach(tr => { tr.onclick = () => rowDetail(form, rows.find(r => r._uuid === tr.dataset.u), () => tabData(body)); tr.onkeydown = e => { if (e.key === 'Enter') tr.click(); }; });
    };
    $('#tQ', body).oninput = e => { U.q = e.target.value; U.page = 0; draw(); };
    draw();
  }
  function rowDetail(form, r, after) {
    const cols = Data.columns(form), edit = can('editData'), M = Data.META_L();
    const s = UI.sheet(`<div class="small muted">${esc(fmt.dt(r._dikirim))} · ${esc(r._enumerator || L('(publik)', '(public)'))} · ${esc(r._status || '')}</div>
      <form id="rdF"><table class="tbl mt">${cols.map(c => { const v = r[c.key], lab = Data.label(c, v); const file = c.q.tipe === 'foto' || c.q.tipe === 'tandatangan';
        return `<tr><th style="width:40%">${esc(c.label)}<div class="small muted"><code>${esc(c.key)}</code></div></th><td>${edit && !file && c.q.tipe !== 'hitung' ? `<input class="inp" data-k="${esc(c.key)}" value="${esc(v === undefined ? '' : v)}">${lab !== v && lab !== '' ? `<div class="small muted">${esc(lab)}</div>` : ''}` : file && v ? `<a href="${esc(v)}" target="_blank" rel="noopener">${esc(L('buka berkas', 'open file'))}</a>` : esc(lab)}</td></tr>`; }).join('')}
      <tr><th>${esc(M._mulai)}</th><td>${esc(fmt.dt(r._mulai))}</td></tr><tr><th>${esc(M._selesai)}</th><td>${esc(fmt.dt(r._selesai))}</td></tr><tr><th>ID</th><td><code>${esc(r._uuid)}</code></td></tr></table>
      ${edit ? `<div class="row mt"><button type="button" class="btn danger line" id="rdDel">${I('trash')} ${esc(L('Hapus', 'Delete'))}</button><span class="grow"></span><button class="btn">${esc(L('Simpan perubahan', 'Save changes'))}</button></div><p class="help">${esc(L('Isi kolom pilihan dengan kode (nilai), bukan label. Kotak centang: kode dipisah spasi.', 'For choice questions enter the code (value), not the label. Checkboxes: codes separated by spaces.'))}</p>` : ''}</form>`, { title: L('Detail respons', 'Response details'), wide: true });
    if (!edit) return;
    $('#rdF', s).onsubmit = async e => {
      e.preventDefault(); const values = {};
      $$('[data-k]', s).forEach(i => { if (String(r[i.dataset.k] ?? '') !== i.value) values[i.dataset.k] = i.value; });
      if (!Object.keys(values).length) { s.remove(); return; }
      try { await API.conn(S.project, 'responseUpdate', { formId: form.id, uuid: r._uuid, values }); Object.assign(r, values); UI.toast(L('Perubahan disimpan', 'Changes saved'), 'ok'); s.remove(); after(); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); }
    };
    $('#rdDel', s).onclick = async () => {
      if (!(await UI.confirm(L('Hapus respons ini? Salinannya disimpan di lembar "terhapus" pada spreadsheet.', 'Delete this response? A copy is kept on the "terhapus" sheet of the spreadsheet.'), L('Hapus', 'Delete'), true))) return;
      try { await API.conn(S.project, 'responseDelete', { formId: form.id, uuids: [r._uuid] }); S.resp[form.id].rows = S.resp[form.id].rows.filter(x => x._uuid !== r._uuid); s.remove(); UI.toast(L('Respons dihapus', 'Response deleted'), 'ok'); after(); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); }
    };
  }

  // tasks (Kanban)
  async function getMembers(force) { if (!S.members || force) { const j = await API.central('members', { id: S.project.id }); S.members = j.members || []; S.memberLimits = j.limits; } return S.members; }
  async function tabTasks(body) {
    const [tj] = await Promise.all([API.conn(S.project, 'tasks'), getMembers().catch(() => [])]);
    S.tasks = tj.tasks || [];
    const me = ARSITU.email(), mine = S.project.role === 'enumerator';
    const who = e => { const m = (S.members || []).find(x => x.email === e); return m ? (m.name || m.email.split('@')[0]) : (e ? e.split('@')[0] : '-'); };
    const list = S.tasks.slice().sort((a, b) => (a.order - b.order) || String(a.due || '9').localeCompare(String(b.due || '9')));
    const card = t => { const late = t.due && t.due < fmt.today() && t.status !== 'done'; const editable = can('tasks') || (mine && t.pic === me); const pct = t.target ? Math.min(100, Math.round(t.done / t.target * 100)) : null;
      return `<div class="tk-card prio-${esc(t.priority)}" data-id="${esc(t.id)}" ${can('tasks') ? 'draggable="true"' : ''} data-ok="${editable ? 1 : ''}" tabindex="0"><div class="tk-t">${esc(t.title)}</div>${t.description ? `<div class="tk-d">${esc(t.description.slice(0, 120))}</div>` : ''}
        ${pct !== null ? `<div class="pbar" title="${t.done}/${t.target}"><i style="width:${pct}%"></i></div><div class="small muted">${fmt.n(t.done)} / ${fmt.n(t.target)}</div>` : ''}
        <div class="tk-f small"><span class="avatar xs">${esc(who(t.pic).charAt(0).toUpperCase())}</span><span class="grow muted">${esc(who(t.pic))}</span>${t.due ? `<span class="${late ? 'late' : 'muted'}">${I('cal')} ${esc(fmt.date(t.due))}</span>` : ''}</div></div>`; };
    body.innerHTML = `<div class="row wrap" style="justify-content:space-between"><div class="small muted">${esc(mine ? L('Tugas Anda dapat diperbarui status dan capaiannya.', 'You can update the status and progress of your own tasks.') : L('Seret kartu antar kolom untuk memindahkan tugas.', 'Drag cards between columns to move tasks.'))}</div>${can('tasks') ? `<button class="btn" id="tkNew">${I('plus')} ${esc(L('Tugas baru', 'New task'))}</button>` : ''}</div>
      <div class="kanban mt">${STATUS().map(s => { const ts = list.filter(t => (t.status || 'todo') === s[0]); return `<div class="kb-col" data-col="${s[0]}"><div class="kb-h"><span class="kb-dot s-${s[0]}"></span>${esc(s[1])}<span class="kb-n">${ts.length}</span></div><div class="kb-list">${ts.map(card).join('') || '<div class="kb-empty">-</div>'}</div>${s[0] === 'todo' && can('tasks') ? `<button class="kb-add" data-add>${I('plus')} ${esc(L('Tambah tugas', 'Add task'))}</button>` : ''}</div>`; }).join('')}</div>`;
    const reload = () => tabTasks(body);
    const nb = $('#tkNew', body); if (nb) nb.onclick = () => editTask(null, reload);
    $$('[data-add]', body).forEach(b => b.onclick = () => editTask(null, reload));
    $$('.tk-card', body).forEach(c => { c.onclick = () => { if (c.dataset.ok) editTask(S.tasks.find(t => t.id === c.dataset.id), reload); }; c.onkeydown = e => { if (e.key === 'Enter') c.click(); }; });
    if (can('tasks')) dnd(body, async (id, col) => {
      const t = S.tasks.find(x => x.id === id); if (!t || t.status === col) return;
      t.status = col; reload();
      try { await API.conn(S.project, 'taskSave', { task: t }); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); reload(); }
    });
  }
  function dnd(root, onDrop) {
    let drag = null;
    $$('.tk-card[draggable]', root).forEach(el => {
      el.addEventListener('dragstart', e => { drag = el; el.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', el.dataset.id); });
      el.addEventListener('dragend', () => { el.classList.remove('dragging'); });
    });
    $$('.kb-col', root).forEach(col => {
      col.addEventListener('dragover', e => { if (drag) { e.preventDefault(); col.classList.add('over'); } });
      col.addEventListener('dragleave', () => col.classList.remove('over'));
      col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('over'); if (drag) onDrop(drag.dataset.id, col.dataset.col); drag = null; });
    });
  }
  async function editTask(t, after) {
    const full = can('tasks'), nt = !t; t = t || { title: '', description: '', status: 'todo', priority: 'sedang', pic: '', due: '', target: 0, done: 0, formId: '' };
    const members = await getMembers().catch(() => []), forms = await getForms().catch(() => []);
    const dis = full ? '' : 'disabled';
    const s = UI.sheet(`<form id="tkF">
      <div class="field"><label>${esc(L('Judul tugas *', 'Task title *'))}</label><input class="inp" name="title" value="${esc(t.title)}" required ${dis}></div>
      <div class="field"><label>${esc(L('Deskripsi', 'Description'))}</label><textarea class="inp" name="description" rows="3" ${dis}>${esc(t.description)}</textarea></div>
      <div class="row"><div class="field grow"><label>Status</label><select class="inp" name="status">${STATUS().map(x => `<option value="${x[0]}" ${t.status === x[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</select></div>
        <div class="field grow"><label>${esc(L('Prioritas', 'Priority'))}</label><select class="inp" name="priority" ${dis}>${[['rendah', L('Rendah', 'Low')], ['sedang', L('Sedang', 'Medium')], ['tinggi', L('Tinggi', 'High')]].map(x => `<option value="${x[0]}" ${t.priority === x[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</select></div></div>
      <div class="row"><div class="field grow"><label>${esc(L('Penanggung jawab (PIC)', 'Owner (PIC)'))}</label><select class="inp" name="pic" ${dis}><option value="">${esc(L('(pilih)', '(choose)'))}</option>${members.map(m => `<option value="${esc(m.email)}" ${t.pic === m.email ? 'selected' : ''}>${esc((m.name || m.email) + ' · ' + (ROLE()[m.role] || m.role))}</option>`).join('')}</select></div>
        <div class="field grow"><label>${esc(L('Tenggat', 'Due date'))}</label><input class="inp" type="date" name="due" value="${esc(t.due)}" ${dis}></div></div>
      <div class="row"><div class="field grow"><label>${esc(L('Target (mis. jumlah responden)', 'Target (e.g. respondents)'))}</label><input class="inp" type="number" min="0" name="target" value="${esc(t.target || '')}" ${dis}></div>
        <div class="field grow"><label>${esc(L('Capaian', 'Progress'))}</label><input class="inp" type="number" min="0" name="done" value="${esc(t.done || '')}"></div></div>
      <div class="field"><label>${esc(L('Formulir terkait', 'Related form'))}</label><select class="inp" name="formId" ${dis}><option value="">${esc(L('(pilih)', '(choose)'))}</option>${forms.map(f => `<option value="${esc(f.id)}" ${t.formId === f.id ? 'selected' : ''}>${esc(f.judul)}</option>`).join('')}</select></div>
      <div class="row mt">${!nt && full ? `<button type="button" class="btn danger line" id="tkDel">${I('trash')}</button>` : ''}<span class="grow"></span><button class="btn">${esc(L('Simpan', 'Save'))}</button></div></form>`, { title: nt ? L('Tugas baru', 'New task') : L('Ubah tugas', 'Edit task') });
    $('#tkF', s).onsubmit = async e => {
      e.preventDefault(); const fd = new FormData(e.target), o = Object.assign({}, t);
      fd.forEach((v, k) => { o[k] = (k === 'target' || k === 'done') ? Number(v) || 0 : v; });
      try { await API.conn(S.project, 'taskSave', { task: full ? o : { id: t.id, status: o.status, done: o.done } }); s.remove(); UI.toast(L('Tugas disimpan', 'Task saved'), 'ok'); after(); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); }
    };
    const d = $('#tkDel', s); if (d) d.onclick = async () => { if (!(await UI.confirm(L('Hapus tugas ini?', 'Delete this task?'), L('Hapus', 'Delete'), true))) return; try { await API.conn(S.project, 'taskDelete', { id: t.id }); s.remove(); after(); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } };
  }

  // team
  async function tabTeam(body) {
    const members = await getMembers(true), lim = S.memberLimits || {}, owner = can('owner'), n = members.length - 1;
    const link = ARSITU.base + 'collect/';
    body.innerHTML = `${owner ? `<div class="card"><h3>${esc(L('Tambah anggota', 'Add a member'))}</h3><form id="mAdd" class="row wrap" style="gap:8px;align-items:flex-end">
        <div class="field grow" style="min-width:220px;margin:0"><label>Email</label><input class="inp" type="email" name="email" required placeholder="nama@contoh.com"></div>
        <div class="field" style="margin:0"><label>${esc(L('Peran', 'Role'))}</label><select class="inp" name="role">${['enumerator', 'manager', 'viewer'].map(r => `<option value="${r}">${esc(ROLE()[r])}</option>`).join('')}</select></div>
        <label class="row small" style="gap:6px;margin-bottom:10px"><input type="checkbox" name="notify" checked> ${esc(L('kirim email undangan', 'send an invitation email'))}</label>
        <button class="btn" ${n >= (lim.members || 50) ? 'disabled' : ''}>${I('plus')} ${esc(L('Tambah', 'Add'))}</button></form>
        <div class="help">${n}/${lim.members || 50} ${esc(L('anggota. Anggota masuk dengan email yang sama (Google atau email + kata sandi) lalu proyek ini langsung muncul.', 'members. Members sign in with the same email (Google or email + password) and the project appears right away.'))}</div>
        <div class="row mt" style="flex-wrap:wrap"><button class="btn sm line" id="mCopy">${I('link')} ${esc(L('Salin tautan aplikasi', 'Copy the app link'))}</button><a class="btn sm line" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(L('Anda diundang ke proyek "' + S.project.name + '" di ARsitu Collect. Masuk/daftar dengan email Anda di ', 'You are invited to the project "' + S.project.name + '" on ARsitu Collect. Sign in/register with your email at ') + link)}">${I('wa')} ${esc(L('Undang lewat WhatsApp', 'Invite via WhatsApp'))}</a></div>
        ${n >= (lim.members || 50) && !lim.premium ? upgradeBox(L('Batas anggota paket Gratis tercapai', 'Free plan member limit reached')) : ''}</div>` : ''}
      <div class="card"><h3>${esc(L('Anggota proyek', 'Project members'))} <span class="chip">${members.length}</span></h3><div class="list">${members.map(m => `<div class="li"><span class="avatar">${esc((m.name || m.email).charAt(0).toUpperCase())}</span><div class="grow"><b>${esc(m.name || m.email.split('@')[0])}</b> ${m.registered ? '' : `<span class="chip warn">${esc(L('belum mendaftar', 'not registered yet'))}</span>`}<div class="small muted">${esc(m.email)} · ${esc(ROLE_HELP()[m.role] || '')}</div></div>
        ${owner && m.role !== 'owner' ? `<select class="inp sm" data-role="${esc(m.email)}" style="width:auto">${['enumerator', 'manager', 'viewer'].map(r => `<option value="${r}" ${m.role === r ? 'selected' : ''}>${esc(ROLE()[r])}</option>`).join('')}</select><button class="ibtn" data-rm="${esc(m.email)}" title="${esc(L('Keluarkan', 'Remove'))}">${I('x')}</button>` : `<span class="chip ${m.role === 'owner' ? 'ok' : 'gray'}">${esc(ROLE()[m.role] || m.role)}</span>`}
        ${!owner && m.email === ARSITU.email() && m.role !== 'owner' ? `<button class="btn sm line" data-leave>${esc(L('Keluar dari proyek', 'Leave project'))}</button>` : ''}</div>`).join('')}</div></div>`;
    const f = $('#mAdd', body);
    if (f) f.onsubmit = async e => { e.preventDefault(); const fd = new FormData(f); try { await API.central('memberAdd', { id: S.project.id, email: fd.get('email'), role: fd.get('role'), notify: !!fd.get('notify') }); UI.toast(L('Anggota ditambahkan', 'Member added'), 'ok'); tabTeam(body); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } };
    const cp = $('#mCopy', body); if (cp) cp.onclick = () => UI.copy(link);
    $$('[data-role]', body).forEach(s => s.onchange = async () => { try { await API.central('memberRole', { id: S.project.id, email: s.dataset.role, role: s.value }); UI.toast(L('Peran diperbarui', 'Role updated'), 'ok'); S.members = null; } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } });
    $$('[data-rm]', body).forEach(b => b.onclick = async () => { if (!(await UI.confirm(L('Keluarkan ', 'Remove ') + b.dataset.rm + L(' dari proyek?', ' from the project?'), L('Keluarkan', 'Remove'), true))) return; try { await API.central('memberRemove', { id: S.project.id, email: b.dataset.rm }); tabTeam(body); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } });
    const lv = $('[data-leave]', body); if (lv) lv.onclick = async () => { if (!(await UI.confirm(L('Keluar dari proyek ini?', 'Leave this project?'), L('Keluar', 'Leave'), true))) return; try { await API.central('memberRemove', { id: S.project.id, email: ARSITU.email() }); S.projects = null; go('#/'); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } };
  }

  // settings & Data Connector wizard
  async function tabSettings(body) {
    const p = S.project, owner = can('owner'), tpl = ARSITU.config.collectTemplateUrl || '';
    let info = null;
    if (p.connector) { try { info = await API.conn(p, 'info'); } catch (e) { info = { error: e.message }; } }
    body.innerHTML = `<div class="card"><h3>${I('folder')} ${esc(L('Penyimpanan data: Konektor Data', 'Data storage: Data Connector'))}</h3>
      <p class="small muted" style="margin-top:0">${esc(L('Formulir, jawaban, foto, dan tugas proyek ini disimpan di Google Spreadsheet & folder Drive milik Anda melalui Konektor Data. Server ARsitu tidak menerima data tersebut.', 'Forms, answers, photos and tasks of this project are stored in your own Google Sheet & Drive folder through the Data Connector. The ARsitu server never receives them.'))}</p>
      ${p.connector ? `<div class="conn-ok">${info && !info.error ? `${I('check')} <b>${esc(L('Terhubung', 'Connected'))}</b> · ${esc(L('versi konektor ', 'connector version '))}${esc(info.version || '')}` : `<span class="err" style="display:inline-block">${esc(ARSITU.errText(new Error(info && info.error || 'CONNECTOR')))}</span>`}</div>
        ${info && info.sheetUrl ? `<div class="row mt" style="flex-wrap:wrap"><a class="btn sm line" target="_blank" rel="noopener" href="${esc(info.sheetUrl)}">${I('table')} ${esc(L('Buka spreadsheet data', 'Open the data spreadsheet'))}</a><a class="btn sm line" target="_blank" rel="noopener" href="${esc(info.folderUrl)}">${I('folder')} ${esc(L('Folder berkas (foto)', 'Files folder (photos)'))}</a></div>` : ''}
        ${owner && info && info.scriptId && ARSITU.googleAvailable() ? `<div class="row mt" style="gap:8px;flex-wrap:wrap"><span class="small muted" id="cVer"></span><button class="btn sm line" id="cUpd">${I('refresh')} ${esc(L('Perbarui kode konektor', 'Update connector code'))}</button></div>` : ''}
        ${owner ? `<details class="mt"><summary class="small" style="cursor:pointer;font-weight:650">${esc(L('Ganti / hubungkan ulang konektor', 'Change / reconnect the connector'))}</summary><div id="wiz"></div></details>` : ''}`
        : owner ? '<div id="wiz"></div>' : `<p class="muted">${esc(L('Koordinator belum menghubungkan penyimpanan data.', 'The coordinator has not connected data storage yet.'))}</p>`}
      </div>
      ${owner ? `<div class="card"><h3>${esc(L('Pengisian publik', 'Public filling'))}</h3><label class="switch"><span>${esc(L('Izinkan formulir yang ditandai "publik" diisi lewat tautan/QR tanpa login', 'Allow forms marked "public" to be answered through a link/QR without signing in'))}</span><input type="checkbox" id="sPub" ${p.publicFill ? 'checked' : ''}></label></div>
      <div class="card"><h3>${esc(L('Proyek', 'Project'))}</h3><form id="sP"><div class="field"><label>${esc(L('Nama proyek', 'Project name'))}</label><input class="inp" name="name" value="${esc(p.name)}" required></div><div class="field"><label>${esc(L('Deskripsi', 'Description'))}</label><textarea class="inp" name="description" rows="2">${esc(p.description || '')}</textarea></div><button class="btn">${esc(L('Simpan', 'Save'))}</button></form></div>
      <div class="card danger-zone"><h3>${esc(L('Hapus proyek', 'Delete project'))}</h3><p class="small muted">${esc(L('Menghapus proyek dari ARsitu dan mengeluarkan semua anggota. Spreadsheet dan folder di Drive Anda TIDAK ikut terhapus.', 'Removes the project from ARsitu and all its members. The spreadsheet and folder in your Drive are NOT deleted.'))}</p><button class="btn danger line" id="sDel">${I('trash')} ${esc(L('Hapus proyek', 'Delete project'))}</button></div>` : ''}`;
    const wz = $('#wiz', body); if (wz) wizard(wz, tpl, () => tabSettings(body));
    const cu = $('#cUpd', body);
    if (cu) {
      fetch('../server/Konektor.gs').then(r => r.text()).then(t => { const m = /KONEKTOR_VERSION = '([^']+)'/.exec(t), latest = m && m[1]; const v = $('#cVer', body); if (v && latest) v.innerHTML = latest === info.version ? esc(L('Versi terbaru.', 'Up to date.')) : `<span class="chip warn">${esc(L('Pembaruan tersedia: ', 'Update available: ') + latest)}</span>`; }).catch(() => {});
      cu.onclick = async () => { cu.disabled = true; try { await Installer.update(info.scriptId); UI.toast(L('Konektor diperbarui', 'Connector updated'), 'ok'); tabSettings(body); } catch (e) { cu.disabled = false; if (!/POPUP_CLOSED/.test(e.message)) UI.toast(ARSITU.errText(e), 'bad'); } };
    }
    const pub = $('#sPub', body); if (pub) pub.onchange = async () => { try { const r = await API.central('projectUpdate', { id: p.id, publicFill: pub.checked }); Object.assign(p, r.project, { role: 'owner' }); UI.toast(L('Disimpan', 'Saved'), 'ok'); } catch (e) { UI.toast(ARSITU.errText(e), 'bad'); } };
    const sp = $('#sP', body); if (sp) sp.onsubmit = async e => { e.preventDefault(); const fd = new FormData(sp); try { const r = await API.central('projectUpdate', { id: p.id, name: fd.get('name'), description: fd.get('description') }); Object.assign(p, r.project, { role: 'owner' }); UI.toast(L('Disimpan', 'Saved'), 'ok'); workspace('pengaturan'); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); } };
    const sd = $('#sDel', body); if (sd) sd.onclick = async () => {
      const t = await UI.prompt(L('Hapus proyek', 'Delete project'), L('Ketik nama proyek untuk konfirmasi: ', 'Type the project name to confirm: ') + p.name, '', { ok: L('Hapus', 'Delete') });
      if (t === null) return; if (t !== p.name) { UI.toast(L('Nama tidak cocok', 'The name does not match'), 'bad'); return; }
      try { await API.central('projectDelete', { id: p.id }); S.projects = null; UI.toast(L('Proyek dihapus', 'Project deleted'), 'ok'); go('#/'); } catch (er) { UI.toast(ARSITU.errText(er), 'bad'); }
    };
  }
  // ---------------------------------------------------------------- Data Connector: automatic installer + manual fallback
  const GOOGLE_STEPS = () => [
    L('Pilih akun Google yang akan menyimpan data proyek.', 'Choose the Google account that will keep the project data.'),
    L('Bila muncul "Google belum memverifikasi aplikasi ini", klik Lanjutan > Buka ... (tidak aman). Ini skrip milik Anda sendiri.', 'If "Google hasn\'t verified this app" appears, click Advanced > Go to ... (unsafe). The script is your own.'),
    L('Klik Izinkan. Halaman "Konektor Data siap ✓" muncul; tutup tab itu.', 'Click Allow. A "Connector ready ✓" page appears; close that tab.')
  ];
  function wizard(el, tpl, done) {
    const p = S.project, auto = ARSITU.googleAvailable() && !!ARSITU.config.serverUrl;
    let saved = null; try { saved = JSON.parse(localStorage.getItem('arsitu.install.' + p.id) || 'null'); } catch (e) { /* ignore */ }
    const st = { folder: null, apiOn: false, busy: false, res: saved, cancelled: false };
    ARSITU.preloadGoogle();
    const manualHtml = `<ol class="wiz">
      <li><b>${esc(L('Salin template spreadsheet', 'Copy the spreadsheet template'))}</b><div class="small muted">${esc(L('Buat salinan (File > Buat salinan) dengan akun Google yang akan menyimpan data.', 'Make a copy (File > Make a copy) with the Google account that will keep the data.'))}</div>${tpl ? `<a class="btn sm line mt" target="_blank" rel="noopener" href="${esc(tpl)}">${I('copy')} ${esc(L('Salin template', 'Copy the template'))}</a>` : `<div class="small err">${esc(L('Admin belum mengisi collectTemplateUrl di config.js.', 'The admin has not set collectTemplateUrl in config.js.'))}</div>`}</li>
      <li><b>${esc(L('Siapkan konektor', 'Prepare the connector'))}</b><div class="small muted">${esc(L('Muat ulang spreadsheet salinan > menu ARsitu > 1. Siapkan konektor > izinkan akses.', 'Reload your copy > ARsitu menu > 1. Siapkan konektor > allow access.'))}</div></li>
      <li><b>${esc(L('Terbitkan sebagai aplikasi web', 'Deploy as a web app'))}</b><div class="small muted">${esc(L('Ekstensi > Apps Script > Terapkan > Deployment baru > Aplikasi web. Jalankan sebagai: Saya. Akses: Siapa saja. Terapkan, lalu salin URL (berakhiran /exec).', 'Extensions > Apps Script > Deploy > New deployment > Web app. Execute as: Me. Access: Anyone. Deploy, then copy the URL (ending in /exec).'))}</div></li>
      <li><b>${esc(L('Tempel URL dan hubungkan', 'Paste the URL and connect'))}</b><form id="wzF" class="row mt" style="gap:8px;flex-wrap:wrap"><input class="inp grow" name="url" required placeholder="https://script.google.com/macros/s/.../exec" style="min-width:240px"><button class="btn sm">${I('link')} ${esc(L('Hubungkan', 'Connect'))}</button></form></li></ol>`;
    function draw() {
      const authStage = !!st.res;
      el.innerHTML = (auto ? `<div class="auto-box">
        <div class="row" style="gap:10px;align-items:flex-start"><span class="big-step">${I('rocket')}</span><div class="grow"><b>${esc(L('Pemasangan otomatis (disarankan, ±1 menit)', 'Automatic setup (recommended, about 1 minute)'))}</b>
          <div class="small muted">${esc(L('ARsitu membuat folder, spreadsheet, dan Konektor Data di Google Drive Anda sendiri. Anda hanya menekan tombol dan mengizinkan akses Google. Tidak perlu menyalin atau menempel apa pun.', 'ARsitu creates the folder, spreadsheet and Data Connector in your own Google Drive. You only press buttons and allow Google access. Nothing to copy or paste.'))}</div></div></div>
        <ol class="wiz mt">
          <li class="${st.apiOn || authStage ? 'done' : 'now'}"><b>${esc(L('Aktifkan Apps Script API (sekali per akun Google)', 'Turn on the Apps Script API (once per Google account)'))}</b>
            <div class="small muted">${esc(L('Buka pengaturan Apps Script, geser "Google Apps Script API" menjadi Aktif (On), lalu kembali ke halaman ini.', 'Open the Apps Script settings, switch "Google Apps Script API" to On, then come back here.'))}</div>
            <div class="row mt" style="gap:8px;flex-wrap:wrap"><a class="btn sm line" target="_blank" rel="noopener" href="https://script.google.com/home/usersettings" id="wzApi">${I('gear')} ${esc(L('Buka pengaturan Apps Script', 'Open Apps Script settings'))}</a>
            <label class="row small" style="gap:6px"><input type="checkbox" id="wzApiOk" ${st.apiOn || authStage ? 'checked' : ''}> ${esc(L('Sudah saya aktifkan', 'I have turned it on'))}</label></div></li>
          <li class="${authStage ? 'done' : st.apiOn ? 'now' : ''}"><b>${esc(L('Pasang konektor di Drive Anda', 'Install the connector in your Drive'))}</b>
            <div class="small muted">${esc(L('Lokasi: ', 'Location: '))}<b>${esc(st.folder ? st.folder.name : 'ARsitu Collect / ' + p.name)}</b>${Installer.pickerAvailable() && !authStage ? ` · <button class="ars-link" id="wzPick">${esc(L('pilih folder lain', 'choose another folder'))}</button>` : ''}</div>
            <div class="small muted">${esc(L('Google akan meminta izin "membuat dan mengelola proyek Apps Script" dan "berkas Drive yang dibuat aplikasi ini". ARsitu tidak dapat membuka berkas Drive Anda yang lain.', 'Google will ask to "create and manage Apps Script projects" and "Drive files created by this app". ARsitu cannot open your other Drive files.'))}</div>
            ${authStage ? `<div class="conn-ok mt">${I('check')} ${esc(L('Terpasang di ', 'Installed in '))}<a target="_blank" rel="noopener" href="${esc(st.res.sheetUrl)}">${esc(L('spreadsheet ini', 'this spreadsheet'))}</a>${st.res.googleEmail ? ' · ' + esc(st.res.googleEmail) : ''}</div>` : `<button class="btn mt" id="wzGo" ${st.busy ? 'disabled' : ''}>${I('rocket')} ${esc(L('Pasang konektor otomatis', 'Install the connector automatically'))}</button>`}
            <div id="wzProg" class="mt"></div></li>
          <li class="${authStage ? 'now' : ''}"><b>${esc(L('Izinkan konektor (sekali)', 'Authorise the connector (once)'))}</b>
            <div class="small muted">${esc(L('Tombol di bawah membuka jendela Google:', 'The button below opens a Google window:'))}</div>
            <ol class="small muted sub">${GOOGLE_STEPS().map(t => `<li>${esc(t)}</li>`).join('')}</ol>
            ${authStage ? `<div class="row mt" style="gap:8px;flex-wrap:wrap"><button class="btn" id="wzAuth">${I('shield')} ${esc(L('Izinkan konektor', 'Authorise connector'))}</button><button class="btn line sm" id="wzRe">${esc(L('Pasang ulang', 'Install again'))}</button></div><div id="wzWait" class="mt"></div>` : ''}</li>
        </ol></div>
        <details class="mt"><summary class="small" style="cursor:pointer;font-weight:650">${esc(L('Cara manual (bila pemasangan otomatis tidak bisa dipakai)', 'Manual method (if automatic setup cannot be used)'))}</summary>${manualHtml}</details>`
        : `<div class="small muted" style="margin-bottom:8px">${esc(L('Pemasangan otomatis memerlukan "Masuk dengan Google" (googleClientId di config.js). Ikuti cara manual berikut.', 'Automatic setup needs Google sign-in (googleClientId in config.js). Follow the manual method below.'))}</div>${manualHtml}`) +
        `<div id="wzMsg"></div><p class="small mt"><button class="ars-link" id="wzHelp">${I('help')} ${esc(L('Panduan lengkap & pemecahan masalah', 'Full guide & troubleshooting'))}</button></p>`;
      const ok = $('#wzApiOk', el); if (ok) ok.onchange = () => { st.apiOn = ok.checked; draw(); };
      const ap = $('#wzApi', el); if (ap) ap.addEventListener('click', () => { setTimeout(() => { st.apiOn = true; draw(); }, 800); });
      const pk = $('#wzPick', el); if (pk) pk.onclick = async () => { try { const f = await Installer.pickFolder(); if (f) { st.folder = f; draw(); } } catch (e) { msg(ARSITU.errText(e)); } };
      const go = $('#wzGo', el); if (go) go.onclick = runInstall;
      const au = $('#wzAuth', el); if (au) au.onclick = authorise;
      const re = $('#wzRe', el); if (re) re.onclick = () => { localStorage.removeItem('arsitu.install.' + p.id); st.res = null; st.cancelled = true; draw(); };
      $('#wzHelp', el).onclick = guide;
      const f = $('#wzF', el); if (f) f.onsubmit = e => { e.preventDefault(); link(e.target.url.value.trim(), $('button', e.target)); };
    }
    function msg(t, ok) { const m = $('#wzMsg', el); if (m) m.innerHTML = t ? `<div class="${ok ? 'conn-ok' : 'err'} mt">${esc(t)}</div>` : ''; }
    async function runInstall() {
      st.busy = true; msg('');
      const prog = $('#wzProg', el), btn = $('#wzGo', el); if (btn) btn.disabled = true;
      const done4 = []; const show = (i, t) => { done4[i] = t; prog.innerHTML = `<ul class="prog">${done4.map((x, k) => x ? `<li class="${k === i ? 'run' : 'ok'}">${k === i ? '<span class="spin sm"></span>' : I('check')} ${esc(x)}</li>` : '').join('')}</ul>`; };
      try {
        st.res = await Installer.install(p, { folderId: st.folder && st.folder.id, onStep: show });
        st.busy = false; st.cancelled = false; draw();
        UI.toast(L('Konektor terpasang. Sekarang klik "Izinkan konektor".', 'Connector installed. Now click "Authorise connector".'), 'ok');
      } catch (e) {
        st.busy = false; draw();
        if (/POPUP_CLOSED/.test(e.message)) return;
        if (e.message === 'SCRIPT_API_OFF') { st.apiOn = false; draw(); }
        msg(ARSITU.errText(e));
      }
    }
    async function authorise() {
      const url = st.res.url;
      window.open(url + (url.indexOf('?') < 0 ? '?' : '&') + 'setup=1', '_blank');
      const w = $('#wzWait', el); st.cancelled = false;
      w.innerHTML = UI.loader(L('Menunggu Anda menyelesaikan jendela Google', 'Waiting for you to finish the Google window'));
      const ok = await Installer.waitReady(url, 600000, () => st.cancelled || !document.body.contains(el));
      if (!ok) { if (document.body.contains(el)) w.innerHTML = `<div class="err">${esc(ARSITU.errText(new Error('AUTH_PENDING')))} <a target="_blank" rel="noopener" href="https://script.google.com/d/${esc(st.res.scriptId)}/edit">${esc(L('Atau buka editor skrip', 'Or open the script editor'))}</a> ${esc(L('> pilih fungsi siapkanKonektor > Jalankan > Izinkan, lalu klik lagi tombol di atas.', '> choose siapkanKonektor > Run > Allow, then click the button above again.'))}</div>`; return; }
      w.innerHTML = UI.loader(L('Menghubungkan ke proyek', 'Linking to the project'));
      await link(url, null);
      localStorage.removeItem('arsitu.install.' + p.id);
    }
    async function link(url, btn) {
      if (btn) btn.disabled = true;
      msg(''); const m = $('#wzMsg', el); m.innerHTML = UI.loader(L('Menghubungkan', 'Connecting'));
      try {
        const b = await API.conn({ id: p.id, connector: url }, 'bind');
        const r = await API.central('projectUpdate', { id: p.id, connector: url });
        Object.assign(p, r.project, { role: 'owner' }); S.forms = null; S.projects = null;
        m.innerHTML = `<div class="conn-ok mt">${I('check')} ${esc(L('Berhasil terhubung! Data proyek tersimpan di ', 'Connected! Project data is stored in '))}<a target="_blank" rel="noopener" href="${esc(b.sheetUrl)}">${esc(L('spreadsheet Anda', 'your spreadsheet'))}</a>.</div>`;
        UI.toast(L('Konektor Data terhubung', 'Data Connector connected'), 'ok');
        setTimeout(done, 1200);
      } catch (er) { if (btn) btn.disabled = false; m.innerHTML = `<div class="err mt">${esc(ARSITU.errText(er))}</div>`; }
    }
    draw();
  }
  function guide() {
    UI.sheet(`<div class="guide">
      <p>${esc(L('Setiap proyek Collect menyimpan formulir, jawaban, foto, dan tugas di Google Drive pemilik proyek. Agar enumerator (tanpa akun Google pun) dan responden publik dapat mengirim jawaban ke Drive Anda, dipasang sebuah skrip kecil milik Anda: Konektor Data. Server ARsitu tidak pernah menerima data tersebut.', 'Each Collect project keeps its forms, answers, photos and tasks in the project owner\'s Google Drive. So that enumerators (even without Google accounts) and public respondents can send answers into your Drive, a small script of your own is installed: the Data Connector. The ARsitu server never receives that data.'))}</p>
      <h4>${esc(L('A. Pemasangan otomatis', 'A. Automatic setup'))}</h4><ol>
        <li>${esc(L('Masuk ke ARsitu dengan akun Google, atau pastikan Anda punya akun Google untuk menyimpan data.', 'Sign in to ARsitu with Google, or have a Google account ready to keep the data.'))}</li>
        <li>${esc(L('Buka ', 'Open '))}<a href="https://script.google.com/home/usersettings" target="_blank" rel="noopener">script.google.com/home/usersettings</a>${esc(L(' dan aktifkan "Google Apps Script API". Cukup sekali untuk akun Google itu.', ' and turn on "Google Apps Script API". Once per Google account.'))}</li>
        <li>${esc(L('Kembali ke Collect > proyek > Pengaturan > klik "Pasang konektor otomatis". Di jendela Google, pilih akun dan centang semua izin.', 'Back in Collect > project > Settings > click "Install the connector automatically". In the Google window, choose the account and tick every permission.'))}</li>
        <li>${esc(L('Klik "Izinkan konektor". Di jendela baru: pilih akun > (bila muncul peringatan) Lanjutan > Buka ... (tidak aman) > Izinkan > tutup tab "Konektor Data siap ✓".', 'Click "Authorise connector". In the new window: choose the account > (if warned) Advanced > Go to ... (unsafe) > Allow > close the "Connector ready ✓" tab.'))}</li>
        <li>${esc(L('ARsitu menyelesaikan sambungan otomatis. Status berubah menjadi "Terhubung".', 'ARsitu finishes the link automatically. The status changes to "Connected".'))}</li></ol>
      <h4>${esc(L('Hasilnya di Drive Anda', 'What you get in your Drive'))}</h4><ul>
        <li>${esc(L('Folder "ARsitu Collect / <nama proyek>" berisi spreadsheet data (lembar formulir, tugas, log, data_<id> per formulir) dan folder berkas untuk foto & tanda tangan.', 'A folder "ARsitu Collect / <project name>" with the data spreadsheet (sheets for forms, tasks, log, data_<id> per form) and a files folder for photos & signatures.'))}</li>
        <li>${esc(L('Folder boleh dipindah atau diganti nama; konektor tetap berjalan. Jangan menghapus spreadsheet atau mengganti nama lembarnya.', 'You may move or rename the folder; the connector keeps working. Do not delete the spreadsheet or rename its sheets.'))}</li></ul>
      <h4>${esc(L('B. Cara manual', 'B. Manual method'))}</h4><p class="small">${esc(L('Pakai bila pemasangan otomatis tidak tersedia (mis. akun Google Workspace kantor memblokir Apps Script API): salin template > menu ARsitu > Siapkan konektor > Terapkan sebagai Aplikasi web (Saya / Siapa saja) > tempel URL /exec > Hubungkan.', 'Use it when automatic setup is unavailable (e.g. a work Google Workspace blocks the Apps Script API): copy the template > ARsitu menu > Siapkan konektor > Deploy as Web app (Me / Anyone) > paste the /exec URL > Connect.'))}</p>
      <h4>${esc(L('Pemecahan masalah', 'Troubleshooting'))}</h4><table class="tbl small">
        <tr><td><b>${esc(L('"Apps Script API belum aktif"', '"Apps Script API is not on"'))}</b></td><td>${esc(L('Aktifkan di script.google.com/home/usersettings, tunggu 1–2 menit, lalu ulangi.', 'Turn it on at script.google.com/home/usersettings, wait 1–2 minutes, then retry.'))}</td></tr>
        <tr><td><b>${esc(L('Jendela Google tidak muncul', 'The Google window does not open'))}</b></td><td>${esc(L('Izinkan pop-up untuk situs ini di browser, lalu klik tombolnya lagi.', 'Allow pop-ups for this site in the browser, then click the button again.'))}</td></tr>
        <tr><td><b>${esc(L('Menunggu terlalu lama', 'Waiting too long'))}</b></td><td>${esc(L('Pastikan Anda menekan Izinkan di jendela Google. Alternatif: buka editor skrip > jalankan siapkanKonektor > Izinkan.', 'Make sure you pressed Allow in the Google window. Alternatively: open the script editor > run siapkanKonektor > Allow.'))}</td></tr>
        <tr><td><b>${esc(L('Akun kantor/kampus (Workspace)', 'Work/school account (Workspace)'))}</b></td><td>${esc(L('Admin domain mungkin melarang aplikasi web "Siapa saja" atau Apps Script API. Pakai akun Gmail pribadi, atau minta admin TI mengizinkannya.', 'The domain admin may block "Anyone" web apps or the Apps Script API. Use a personal Gmail account, or ask IT to allow it.'))}</td></tr>
        <tr><td><b>${esc(L('Ingin memindah data ke akun lain', 'Moving data to another account'))}</b></td><td>${esc(L('Pasang ulang konektor dengan akun baru (proyek tetap sama). Data lama tetap di spreadsheet lama.', 'Reinstall the connector with the new account (same project). Old data stays in the old spreadsheet.'))}</td></tr></table>
    </div>`, { title: L('Panduan Konektor Data', 'Data Connector guide'), wide: true });
  }

  // ---------------------------------------------------------------- builder & filling in
  async function builder(fid) {
    if (!can('manageForms')) return go('#/p/' + S.project.id + '/formulir');
    const forms = await getForms(true);
    let form = fid === 'new' ? { judul: '', deskripsi: '', status: 'draft', publik: false, pertanyaan: [] } : forms.find(f => f.id === fid);
    if (!form) { UI.toast(L('Formulir tidak ditemukan', 'Form not found'), 'bad'); return go('#/p/' + S.project.id + '/formulir'); }
    Builder.mount(app(), form, {
      project: S.project,
      onSave: async (f) => { const j = await API.conn(S.project, 'formSave', { form: f }); S.forms = null; ARSITU.log('form', (f.id ? 'ubah ' : 'buat ') + f.judul, 'collect'); if (!f.id) history.replaceState(null, '', '#/p/' + S.project.id + '/edit/' + j.form.id); return j.form; },
      onClose: () => go('#/p/' + S.project.id + '/formulir')
    });
  }
  async function fill(fid) {
    const forms = await getForms().catch(() => S.forms || []);
    const form = (forms || []).find(f => f.id === fid);
    if (!form) { UI.toast(L('Formulir tidak tersedia', 'Form not available'), 'bad'); return go('#/p/' + S.project.id + '/formulir'); }
    document.body.classList.add('filling');
    const proj = S.project;
    Renderer.mount(app(), {
      form, project: { name: proj.name }, mode: 'enumerator', enumerator: ARSITU.email(),
      onSubmit: async (item) => { const r = await API.submit(proj, item); S.resp[form.id] = null; return r; },
      onDone: () => go('#/p/' + proj.id + '/formulir'), onClose: () => go('#/p/' + proj.id + '/formulir')
    });
  }
  async function publicFill(pid, fid) {
    document.body.classList.add('filling');
    app().innerHTML = UI.loader(L('Membuka formulir', 'Opening the form'));
    const key = 'pub_' + pid + '_' + fid;
    let project, form;
    try {
      const pj = await ARSITU.post({ a: 'publicProject', id: pid });
      if (!pj.publicFill || !pj.connector) throw new Error(L('Pengisian publik untuk proyek ini tidak aktif.', 'Public filling is turned off for this project.'));
      project = { id: pid, connector: pj.connector, name: pj.name };
      const fj = await API.conn(project, 'formGet', { id: fid }, { anonymous: true });
      form = fj.form;
      Store.put('cache', { t: Date.now(), v: { project, form } }, key).catch(() => {});
    } catch (e) {
      const c = e.message === 'NETWORK' ? await Store.get('cache', key).catch(() => null) : null;
      if (c) { project = c.v.project; form = c.v.form; }
      else { app().innerHTML = `<div class="wrap narrow mt2">${UI.empty(ARSITU.errText(e), 'lock')}</div>`; return; }
    }
    document.title = form.judul + ' · ARsitu Collect';
    Renderer.mount(app(), { form, project, mode: 'publik', onSubmit: (item) => API.submit(project, item, true) });
  }
  async function queuePage() {
    const list = await API.queueAll();
    app().innerHTML = UI.topbar(L('Antrean offline', 'Offline queue')) + `<div class="wrap mt"><p class="small muted">${esc(L('Jawaban yang belum terkirim tersimpan di perangkat ini dan dikirim otomatis saat online.', 'Answers not yet sent are kept on this device and sent automatically when online.'))}</p>
      <div class="row"><button class="btn" id="qSend" ${list.length ? '' : 'disabled'}>${I('sync')} ${esc(L('Kirim sekarang', 'Send now'))}</button></div>
      <div class="list mt">${list.map(r => `<div class="li"><div class="grow"><b>${esc(r.project.name || r.project.id)}</b><div class="small muted">${esc(fmt.dt(r.added))} · ${esc(r.email || L('publik', 'public'))}${r.error ? ' · <span style="color:var(--bad)">' + esc(ARSITU.errText(new Error(r.error))) + '</span>' : ''}</div></div><button class="ibtn" data-rm="${esc(r.uuid)}" title="${esc(L('Buang', 'Discard'))}">${I('trash')}</button></div>`).join('') || UI.empty(L('Antrean kosong. Semua jawaban sudah terkirim.', 'The queue is empty. Every answer has been sent.'), 'check')}</div></div>`;
    bindBack();
    $('#qSend').onclick = async () => { const n = await API.flush(); UI.toast(L(n + ' jawaban terkirim', n + ' answers sent'), n ? 'ok' : ''); queuePage(); };
    $$('[data-rm]').forEach(b => b.onclick = async () => { if (!(await UI.confirm(L('Buang jawaban ini dari perangkat? Jawaban yang dibuang tidak dapat dikembalikan.', 'Discard this answer from the device? It cannot be recovered.'), L('Buang', 'Discard'), true))) return; await API.removeQueued(b.dataset.rm); queuePage(); });
  }

  // ---------------------------------------------------------------- boot
  function boot() {
    document.documentElement.lang = ARSITU.lang();
    appbar(); UI.netbar();
    window.addEventListener('hashchange', route);
    ARSITU.on('session', () => { appbar(); });
    route();
    if (ARSITU.signedIn() && navigator.onLine) ARSITU.refresh().then(appbar).catch(() => {});
    API.flush().catch(() => {});
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  return { boot, route, S };
})();
document.addEventListener('DOMContentLoaded', App.boot);
