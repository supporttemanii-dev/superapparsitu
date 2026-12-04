/*
 * ARsitu Collect — automatic Data Connector installer.
 *
 * Runs entirely in the project owner's browser with the owner's own Google permission. In the owner's Google Drive it:
 *   1. creates a folder "ARsitu Collect / <project>" (or uses a folder the owner picks),
 *   2. creates the data spreadsheet in it,
 *   3. creates an Apps Script project bound to that spreadsheet with the Konektor code (server/Konektor.gs on this site),
 *   4. publishes it as a web app (runs as the owner, reachable by the project's members and public links).
 * The owner then authorises the connector once in a Google window, and the app links it to the project.
 * Nothing passes through the ARsitu server: it only stores the connector URL.
 */
const Installer = (() => {
  const SCRIPT_SCOPES = ['https://www.googleapis.com/auth/script.projects', 'https://www.googleapis.com/auth/script.deployments'];
  const DRIVE = 'https://www.googleapis.com/drive/v3/files', SCRIPT = 'https://script.googleapis.com/v1/projects';
  const FOLDER = 'application/vnd.google-apps.folder', SHEET = 'application/vnd.google-apps.spreadsheet';
  let fetchImpl = (u, o) => fetch(u, o);

  async function g(token, method, url, body) {
    const r = await fetchImpl(url, { method, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    let j = {}; try { j = await r.json(); } catch (e) { /* empty body */ }
    if (!r.ok) {
      const m = (j.error && (j.error.message || j.error.status)) || ('HTTP ' + r.status);
      if (/Apps Script API|usersettings|has not enabled|not enabled the Apps Script/i.test(m)) throw new Error('SCRIPT_API_OFF');
      throw new Error(m);
    }
    return j;
  }
  const q = s => encodeURIComponent(s);

  // the "ARsitu Collect" folder this app created earlier in the owner's Drive (drive.file only sees the app's own files)
  async function rootFolder(token) {
    const found = await g(token, 'GET', DRIVE + '?q=' + q("mimeType='" + FOLDER + "' and trashed=false and appProperties has { key='arsitu' and value='collect-root' }") + '&fields=files(id,name)&spaces=drive');
    if (found.files && found.files.length) return found.files[0].id;
    const f = await g(token, 'POST', DRIVE + '?fields=id', { name: 'ARsitu Collect', mimeType: FOLDER, appProperties: { arsitu: 'collect-root' } });
    return f.id;
  }
  async function connectorSource() {
    const base = ARSITU.base + 'server/';
    const [code, manifest] = await Promise.all([fetch(base + 'Konektor.gs').then(r => { if (!r.ok) throw new Error('Konektor.gs'); return r.text(); }), fetch(base + 'appsscript.json').then(r => r.text())]);
    const central = ARSITU.config.serverUrl;
    if (!central) throw new Error('NO_SERVER');
    const src = code.replace(/var CENTRAL_URL = '[^']*';/, "var CENTRAL_URL = '" + central.replace(/'/g, '') + "';");
    if (src.indexOf(central) < 0) throw new Error('CENTRAL_URL');
    return [{ name: 'Konektor', type: 'SERVER_JS', source: src }, { name: 'appsscript', type: 'JSON', source: manifest }];
  }
  function webAppUrl(dep) {
    const ep = (dep.entryPoints || []).find(e => e.entryPointType === 'WEB_APP');
    return (ep && ep.webApp && ep.webApp.url) || ('https://script.google.com/macros/s/' + dep.deploymentId + '/exec');
  }

  /* Install. opts: { folderId?, onStep(i, text) } → { url, scriptId, sheetId, sheetUrl, folderId } */
  async function install(project, opts) {
    opts = opts || {};
    const step = (i, t) => opts.onStep && opts.onStep(i, t);
    step(1, L('Meminta izin Google…', 'Asking Google for permission…'));
    const tk = await ARSITU.googleTokenFor(SCRIPT_SCOPES), token = tk.token;
    step(2, L('Membuat folder & spreadsheet di Drive Anda…', 'Creating the folder & spreadsheet in your Drive…'));
    let parent = opts.folderId;
    if (!parent) {
      const root = await rootFolder(token);
      parent = (await g(token, 'POST', DRIVE + '?fields=id', { name: project.name, mimeType: FOLDER, parents: [root] })).id;
    }
    const sheet = await g(token, 'POST', DRIVE + '?fields=id,webViewLink', { name: 'ARsitu Collect – ' + project.name, mimeType: SHEET, parents: [parent], appProperties: { arsitu: 'collect-data', project: project.id } });
    step(3, L('Memasang Konektor Data…', 'Installing the Data Connector…'));
    const files = await connectorSource();
    const sp = await g(token, 'POST', SCRIPT, { title: 'ARsitu Collect – Konektor (' + project.name + ')', parentId: sheet.id });
    await g(token, 'PUT', SCRIPT + '/' + sp.scriptId + '/content', { files });
    step(4, L('Menerbitkan konektor…', 'Publishing the connector…'));
    const ver = await g(token, 'POST', SCRIPT + '/' + sp.scriptId + '/versions', { description: 'ARsitu Collect ' + new Date().toISOString().slice(0, 10) });
    const dep = await g(token, 'POST', SCRIPT + '/' + sp.scriptId + '/deployments', { versionNumber: ver.versionNumber, manifestFileName: 'appsscript', description: 'ARsitu Collect' });
    const res = { url: webAppUrl(dep), scriptId: sp.scriptId, sheetId: sheet.id, sheetUrl: sheet.webViewLink || ('https://docs.google.com/spreadsheets/d/' + sheet.id), folderId: parent, googleEmail: tk.email };
    try { localStorage.setItem('arsitu.install.' + project.id, JSON.stringify(res)); } catch (e) { /* ignore */ }
    return res;
  }

  // Is the connector authorised and answering JSON yet?
  async function ready(url) {
    try {
      const r = await fetchImpl(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a: 'ping' }), redirect: 'follow' });
      const j = await r.json();
      return !!(j && j.ok && j.app === 'arsitu-connector');
    } catch (e) { return false; }
  }
  async function waitReady(url, ms, isCancelled) {
    const end = Date.now() + (ms || 300000);
    while (Date.now() < end) { if (isCancelled && isCancelled()) return false; if (await ready(url)) return true; await new Promise(r => setTimeout(r, 3000)); }
    return false;
  }

  /* Update an installed connector to the code currently on this site (same URL) */
  async function update(scriptId) {
    const tk = await ARSITU.googleTokenFor(SCRIPT_SCOPES), token = tk.token;
    const files = await connectorSource();
    await g(token, 'PUT', SCRIPT + '/' + scriptId + '/content', { files });
    const ver = await g(token, 'POST', SCRIPT + '/' + scriptId + '/versions', { description: 'ARsitu Collect update ' + new Date().toISOString().slice(0, 10) });
    const list = await g(token, 'GET', SCRIPT + '/' + scriptId + '/deployments');
    const dep = (list.deployments || []).find(d => (d.entryPoints || []).some(e => e.entryPointType === 'WEB_APP'));
    if (!dep) throw new Error('NO_DEPLOYMENT');
    await g(token, 'PUT', SCRIPT + '/' + scriptId + '/deployments/' + dep.deploymentId, { deploymentConfig: { scriptId, versionNumber: ver.versionNumber, manifestFileName: 'appsscript', description: 'ARsitu Collect' } });
    return { url: webAppUrl(dep), version: ver.versionNumber };
  }

  /* Optional: let the owner choose a Drive folder with the Google Picker (needs googleApiKey + googleAppId in config.js) */
  const pickerAvailable = () => !!(ARSITU.config.googleApiKey && ARSITU.config.googleAppId && ARSITU.config.googleClientId);
  async function pickFolder() {
    const tk = await ARSITU.googleTokenFor(SCRIPT_SCOPES);
    await Lib.load('https://apis.google.com/js/api.js');
    await new Promise((res, rej) => window.gapi.load('picker', { callback: res, onerror: rej }));
    return new Promise(resolve => {
      const P = window.google.picker;
      const view = new P.DocsView(P.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes(FOLDER);
      new P.PickerBuilder().addView(view).setOAuthToken(tk.token).setDeveloperKey(ARSITU.config.googleApiKey).setAppId(String(ARSITU.config.googleAppId))
        .setTitle(L('Pilih folder untuk data proyek', 'Choose a folder for the project data'))
        .setCallback(d => { if (d.action === P.Action.PICKED) resolve({ id: d.docs[0].id, name: d.docs[0].name }); else if (d.action === P.Action.CANCEL) resolve(null); }).build().setVisible(true);
    });
  }

  return { install, update, ready, waitReady, pickFolder, pickerAvailable, SCRIPT_SCOPES, _setFetch: f => { fetchImpl = f; } };
})();
