/*
 * ARsitu Meta: automatic Data Connector installer (same approach as ARsitu Collect).
 * In the review owner's Google Drive, with the owner's own Google permission, it creates a folder "ARsitu Meta / <review>",
 * a spreadsheet, an Apps Script project bound to it with server/KonektorMeta.gs, and a web-app deployment.
 * Nothing passes through the ARsitu server: it only stores the connector URL.
 */
const MetaInstaller = (() => {
  const SCOPES = ['https://www.googleapis.com/auth/script.projects', 'https://www.googleapis.com/auth/script.deployments'];
  const DRIVE = 'https://www.googleapis.com/drive/v3/files', SCRIPT = 'https://script.googleapis.com/v1/projects';
  const FOLDER = 'application/vnd.google-apps.folder', SHEET = 'application/vnd.google-apps.spreadsheet';
  async function g(token, method, url, body) {
    const r = await fetch(url, { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    let j = {}; try { j = await r.json(); } catch (e) { /* empty body */ }
    if (!r.ok) { const m = (j.error && (j.error.message || j.error.status)) || ('HTTP ' + r.status); if (/Apps Script API|usersettings|has not enabled|not enabled the Apps Script/i.test(m)) throw new Error('SCRIPT_API_OFF'); throw new Error(m); }
    return j;
  }
  const q = s => encodeURIComponent(s);
  async function rootFolder(token) {
    const found = await g(token, 'GET', DRIVE + '?q=' + q("mimeType='" + FOLDER + "' and trashed=false and appProperties has { key='arsitu' and value='meta-root' }") + '&fields=files(id,name)&spaces=drive');
    if (found.files && found.files.length) return found.files[0].id;
    return (await g(token, 'POST', DRIVE + '?fields=id', { name: 'ARsitu Meta', mimeType: FOLDER, appProperties: { arsitu: 'meta-root' } })).id;
  }
  async function source() {
    const base = ARSITU.base + 'server/';
    const [code, manifest] = await Promise.all([fetch(base + 'KonektorMeta.gs').then(r => { if (!r.ok) throw new Error('KonektorMeta.gs'); return r.text(); }), fetch(base + 'appsscript.json').then(r => r.text())]);
    const central = ARSITU.config.serverUrl; if (!central) throw new Error('NO_SERVER');
    const src = code.replace(/var CENTRAL_URL = '[^']*';/, "var CENTRAL_URL = '" + central.replace(/'/g, '') + "';");
    if (src.indexOf(central) < 0) throw new Error('CENTRAL_URL');
    return [{ name: 'KonektorMeta', type: 'SERVER_JS', source: src }, { name: 'appsscript', type: 'JSON', source: manifest }];
  }
  function webAppUrl(dep) { const ep = (dep.entryPoints || []).find(e => e.entryPointType === 'WEB_APP'); return (ep && ep.webApp && ep.webApp.url) || ('https://script.google.com/macros/s/' + dep.deploymentId + '/exec'); }
  async function install(project, onStep) {
    const step = (i, t) => onStep && onStep(i, t);
    step(1, L('Meminta izin Google', 'Asking Google for permission'));
    const tk = await ARSITU.googleTokenFor(SCOPES), token = tk.token;
    step(2, L('Membuat folder & spreadsheet di Drive Anda', 'Creating the folder & spreadsheet in your Drive'));
    const root = await rootFolder(token), parent = (await g(token, 'POST', DRIVE + '?fields=id', { name: project.name, mimeType: FOLDER, parents: [root] })).id;
    const sheet = await g(token, 'POST', DRIVE + '?fields=id,webViewLink', { name: 'ARsitu Meta, ' + project.name, mimeType: SHEET, parents: [parent], appProperties: { arsitu: 'meta-data', project: project.id } });
    step(3, L('Memasang Konektor Data', 'Installing the Data Connector'));
    const files = await source(), sp = await g(token, 'POST', SCRIPT, { title: 'ARsitu Meta, Konektor (' + project.name + ')', parentId: sheet.id });
    await g(token, 'PUT', SCRIPT + '/' + sp.scriptId + '/content', { files });
    step(4, L('Menerbitkan konektor', 'Publishing the connector'));
    const ver = await g(token, 'POST', SCRIPT + '/' + sp.scriptId + '/versions', { description: 'ARsitu Meta ' + new Date().toISOString().slice(0, 10) });
    const dep = await g(token, 'POST', SCRIPT + '/' + sp.scriptId + '/deployments', { versionNumber: ver.versionNumber, manifestFileName: 'appsscript', description: 'ARsitu Meta' });
    const res = { url: webAppUrl(dep), scriptId: sp.scriptId, sheetUrl: sheet.webViewLink || ('https://docs.google.com/spreadsheets/d/' + sheet.id), googleEmail: tk.email };
    try { localStorage.setItem('arsitu.metainstall.' + project.id, JSON.stringify(res)); } catch (e) { /* ignore */ }
    return res;
  }
  async function ready(url) { try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a: 'ping' }), redirect: 'follow' }); const j = await r.json(); return !!(j && j.ok && j.app === 'arsitu-meta-connector'); } catch (e) { return false; } }
  async function waitReady(url, ms, cancelled) { const end = Date.now() + (ms || 300000); while (Date.now() < end) { if (cancelled && cancelled()) return false; if (await ready(url)) return true; await new Promise(r => setTimeout(r, 3000)); } return false; }
  async function update(scriptId) {
    const tk = await ARSITU.googleTokenFor(SCOPES), token = tk.token, files = await source();
    await g(token, 'PUT', SCRIPT + '/' + scriptId + '/content', { files });
    const ver = await g(token, 'POST', SCRIPT + '/' + scriptId + '/versions', { description: 'ARsitu Meta update ' + new Date().toISOString().slice(0, 10) });
    const list = await g(token, 'GET', SCRIPT + '/' + scriptId + '/deployments');
    const dep = (list.deployments || []).find(d => (d.entryPoints || []).some(e => e.entryPointType === 'WEB_APP'));
    if (!dep) throw new Error('NO_DEPLOYMENT');
    await g(token, 'PUT', SCRIPT + '/' + scriptId + '/deployments/' + dep.deploymentId, { deploymentConfig: { scriptId, versionNumber: ver.versionNumber, manifestFileName: 'appsscript', description: 'ARsitu Meta' } });
  }

  // the setup card in Settings: automatic installation, or the manual way (copy the code into a new spreadsheet)
  function wizard(el, project, onLinked) {
    const auto = ARSITU.googleAvailable() && !!ARSITU.config.serverUrl;
    let saved = null; try { saved = JSON.parse(localStorage.getItem('arsitu.metainstall.' + project.id) || 'null'); } catch (e) { /* ignore */ }
    const st = { apiOn: false, busy: false, res: saved, cancelled: false };
    ARSITU.preloadGoogle();
    const manual = `<ol class="wiz"><li><b>${esc(L('Buat Google Spreadsheet baru', 'Create a new Google Sheet'))}</b><div class="small muted">${esc(L('Dengan akun Google yang akan menyimpan data review, lalu buka Ekstensi > Apps Script.', 'With the Google account that will keep the review data, then open Extensions > Apps Script.'))}</div></li>
      <li><b>${esc(L('Tempel kode konektor', 'Paste the connector code'))}</b><div class="small muted">${esc(L('Ganti isi Code.gs dengan kode berikut (CENTRAL_URL sudah terisi), simpan, lalu jalankan fungsi siapkanKonektor dan izinkan akses.', 'Replace Code.gs with the code below (CENTRAL_URL is filled in), save, then run siapkanKonektor and allow access.'))}</div><button class="btn sm line mt" id="wzCode">${I('copy')} ${esc(L('Salin kode konektor', 'Copy the connector code'))}</button></li>
      <li><b>${esc(L('Terbitkan sebagai aplikasi web', 'Deploy as a web app'))}</b><div class="small muted">${esc(L('Terapkan > Deployment baru > Aplikasi web. Jalankan sebagai: Saya. Akses: Siapa saja. Salin URL berakhiran /exec.', 'Deploy > New deployment > Web app. Execute as: Me. Access: Anyone. Copy the URL ending in /exec.'))}</div></li>
      <li><b>${esc(L('Tempel URL dan hubungkan', 'Paste the URL and connect'))}</b><form id="wzF" class="row mt" style="gap:8px;flex-wrap:wrap"><input class="inp grow" name="url" required placeholder="https://script.google.com/macros/s/.../exec" style="min-width:240px"><button class="btn sm">${I('link')} ${esc(L('Hubungkan', 'Connect'))}</button></form></li></ol>`;
    function draw() {
      const authStage = !!st.res;
      el.innerHTML = (auto ? `<div class="auto-box"><div class="row" style="gap:10px;align-items:flex-start"><span class="big-step">${I('rocket')}</span><div class="grow"><b>${esc(L('Pemasangan otomatis (disarankan, sekitar 1 menit)', 'Automatic setup (recommended, about 1 minute)'))}</b><div class="small muted">${esc(L('ARsitu membuat folder, spreadsheet, dan Konektor Data di Google Drive Anda sendiri.', 'ARsitu creates the folder, spreadsheet and Data Connector in your own Google Drive.'))}</div></div></div>
        <ol class="wiz mt"><li class="${st.apiOn || authStage ? 'done' : 'now'}"><b>${esc(L('Aktifkan Apps Script API (sekali per akun Google)', 'Turn on the Apps Script API (once per Google account)'))}</b><div class="row mt" style="gap:8px;flex-wrap:wrap"><a class="btn sm line" target="_blank" rel="noopener" href="https://script.google.com/home/usersettings" id="wzApi">${I('gear')} ${esc(L('Buka pengaturan Apps Script', 'Open Apps Script settings'))}</a><label class="row small" style="gap:6px"><input type="checkbox" id="wzApiOk" ${st.apiOn || authStage ? 'checked' : ''}> ${esc(L('Sudah saya aktifkan', 'I have turned it on'))}</label></div></li>
          <li class="${authStage ? 'done' : st.apiOn ? 'now' : ''}"><b>${esc(L('Pasang konektor di Drive Anda', 'Install the connector in your Drive'))}</b><div class="small muted">${esc(L('Lokasi: ARsitu Meta / ', 'Location: ARsitu Meta / ')) + esc(project.name)}</div>
            ${authStage ? `<div class="conn-ok mt">${I('check')} ${esc(L('Terpasang di ', 'Installed in '))}<a target="_blank" rel="noopener" href="${esc(st.res.sheetUrl)}">${esc(L('spreadsheet ini', 'this spreadsheet'))}</a></div>` : `<button class="btn mt" id="wzGo" ${st.busy ? 'disabled' : ''}>${I('rocket')} ${esc(L('Pasang konektor otomatis', 'Install the connector automatically'))}</button>`}<div id="wzProg" class="mt"></div></li>
          <li class="${authStage ? 'now' : ''}"><b>${esc(L('Izinkan konektor (sekali)', 'Authorise the connector (once)'))}</b><div class="small muted">${esc(L('Tombol di bawah membuka jendela Google. Pilih akun Anda, klik Lanjutan (Advanced) bila muncul peringatan, lalu Izinkan. Tutup tab itu dan kembali ke sini.', 'The button below opens a Google window. Choose your account, click Advanced if a warning appears, then Allow. Close that tab and come back here.'))}</div>
            ${authStage ? `<div class="row mt" style="gap:8px;flex-wrap:wrap"><button class="btn" id="wzAuth">${I('shield')} ${esc(L('Izinkan konektor', 'Authorise connector'))}</button><button class="btn line sm" id="wzRe">${esc(L('Pasang ulang', 'Install again'))}</button></div><div id="wzWait" class="mt"></div>` : ''}</li></ol></div>
        <details class="mt"><summary class="small" style="cursor:pointer;font-weight:650">${esc(L('Cara manual', 'Manual method'))}</summary>${manual}</details>`
        : `<div class="small muted" style="margin-bottom:8px">${esc(L('Pemasangan otomatis memerlukan "Masuk dengan Google" (googleClientId di config.js). Ikuti cara manual berikut.', 'Automatic setup needs Google sign-in (googleClientId in config.js). Follow the manual method below.'))}</div>${manual}`) + '<div id="wzMsg"></div>';
      const ok = $('#wzApiOk', el); if (ok) ok.onchange = () => { st.apiOn = ok.checked; draw(); };
      const ap = $('#wzApi', el); if (ap) ap.addEventListener('click', () => setTimeout(() => { st.apiOn = true; draw(); }, 800));
      const go = $('#wzGo', el); if (go) go.onclick = run;
      const au = $('#wzAuth', el); if (au) au.onclick = authorise;
      const re = $('#wzRe', el); if (re) re.onclick = () => { localStorage.removeItem('arsitu.metainstall.' + project.id); st.res = null; st.cancelled = true; draw(); };
      const cd = $('#wzCode', el); if (cd) cd.onclick = async () => { try { const f = await source(); UI.copy(f[0].source); } catch (e) { msg(ARSITU.errText(e)); } };
      const f = $('#wzF', el); if (f) f.onsubmit = e => { e.preventDefault(); link(e.target.url.value.trim()); };
    }
    function msg(t, good) { const m = $('#wzMsg', el); if (m) m.innerHTML = t ? `<div class="${good ? 'conn-ok' : 'err'} mt">${esc(t)}</div>` : ''; }
    async function run() {
      st.busy = true; msg(''); const prog = $('#wzProg', el), done4 = [];
      const show = (i, t) => { done4[i] = t; prog.innerHTML = `<ul class="prog">${done4.map((x, k) => x ? `<li class="${k === i ? 'run' : 'ok'}">${k === i ? '<span class="spin sm"></span>' : I('check')} ${esc(x)}</li>` : '').join('')}</ul>`; };
      try { st.res = await install(project, show); st.busy = false; draw(); UI.toast(L('Konektor terpasang. Sekarang klik "Izinkan konektor".', 'Connector installed. Now click "Authorise connector".'), 'ok'); }
      catch (e) { st.busy = false; draw(); if (/POPUP_CLOSED/.test(e.message)) return; if (e.message === 'SCRIPT_API_OFF') { st.apiOn = false; draw(); } msg(ARSITU.errText(e)); }
    }
    async function authorise() {
      const url = st.res.url; window.open(url + (url.indexOf('?') < 0 ? '?' : '&') + 'setup=1', '_blank');
      const w = $('#wzWait', el); st.cancelled = false; w.innerHTML = UI.loader(L('Menunggu Anda menyelesaikan jendela Google', 'Waiting for you to finish the Google window'));
      const ok = await waitReady(url, 600000, () => st.cancelled || !document.body.contains(el));
      if (!ok) { if (document.body.contains(el)) w.innerHTML = `<div class="err">${esc(L('Konektor belum diizinkan. Coba lagi, atau buka editor skrip lalu jalankan siapkanKonektor.', 'The connector is not authorised yet. Try again, or open the script editor and run siapkanKonektor.'))} <a target="_blank" rel="noopener" href="https://script.google.com/d/${esc(st.res.scriptId)}/edit">${esc(L('Editor skrip', 'Script editor'))}</a></div>`; return; }
      w.innerHTML = UI.loader(L('Menghubungkan ke review', 'Linking to the review'));
      await link(url); localStorage.removeItem('arsitu.metainstall.' + project.id);
    }
    async function link(url) {
      const m = $('#wzMsg', el); m.innerHTML = UI.loader(L('Menghubungkan', 'Connecting'));
      try { await onLinked(url); UI.toast(L('Konektor Data terhubung', 'Data Connector connected'), 'ok'); }
      catch (er) { m.innerHTML = `<div class="err mt">${esc(ARSITU.errText(er))}</div>`; }
    }
    draw();
  }
  return { install, update, ready, wizard };
})();
