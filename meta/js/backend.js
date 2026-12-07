/*
 * ARsitu Meta: where a review lives.
 *   Team project:  the project's Konektor Data (server/KonektorMeta.gs) in the owner's Google Drive, called over HTTPS.
 *   Local project: the same connector code, run inside this browser with a small Apps Script stand-in, saved in IndexedDB.
 * Both answer the same calls (state, refs, import, vote, resolve, ...), so the screens do not need to know which is used.
 */
const MetaStore = (() => {
  const DB = 'arsitu_meta', VER = 1;
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, VER);
      r.onupgradeneeded = () => { const d = r.result; ['projects', 'files', 'cache'].forEach(n => { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); }); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(store, mode, fn) {
    const d = await db();
    return new Promise((res, rej) => { const t = d.transaction(store, mode), s = t.objectStore(store), out = fn(s); t.oncomplete = () => res(out && out.result !== undefined ? out.result : out && out.readyState ? out.result : undefined); t.onerror = () => rej(t.error); });
  }
  return {
    put: (store, key, val) => tx(store, 'readwrite', s => s.put(val, key)),
    get: (store, key) => tx(store, 'readonly', s => s.get(key)),
    del: (store, key) => tx(store, 'readwrite', s => s.delete(key)),
    keys: (store) => tx(store, 'readonly', s => s.getAllKeys())
  };
})();

const Backend = (() => {
  const READ = { ping: 1, info: 1, state: 1, refs: 1, fileGet: 1, extractions: 1, robs: 1, log: 1 };

  // ---------------------------------------------------------------- team project: HTTPS to the connector
  function remote(project) {
    const call = async (a, body) => {
      if (!project.connector) throw new Error('NOT_BOUND');
      const s = ARSITU.session(), payload = Object.assign({ a, project: project.id, session: s ? s.token : '' }, body || {});
      let r;
      try { r = await fetch(project.connector, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), redirect: 'follow' }); }
      catch (e) { throw new Error('NETWORK'); }
      let j; try { j = await r.json(); } catch (e) { throw new Error('CONNECTOR'); }
      if (!j || j.ok === false) throw new Error((j && j.error) || 'CONNECTOR');
      return j;
    };
    return { kind: 'team', project, call };
  }

  // ---------------------------------------------------------------- local project: the connector code in this browser
  let source = null;
  async function connectorCode() {
    if (source) return source;
    const r = await fetch('../server/KonektorMeta.gs', { cache: 'no-cache' });
    if (!r.ok) throw new Error('KonektorMeta.gs');
    source = await r.text();
    return source;
  }
  function gas(state, fileStore) {
    function sheetObj(name) {
      const data = state.sheets[name];
      const last = () => { for (let i = data.length - 1; i >= 0; i--) if ((data[i] || []).some(v => v !== '' && v !== undefined && v !== null)) return i + 1; return 0; };
      const sh = {
        getName: () => name, getLastRow: last,
        getLastColumn: () => data.reduce((m, r) => Math.max(m, (r || []).length), 0),
        getMaxRows: () => Math.max(1000, data.length), setFrozenRows() {}, hideColumns() {},
        appendRow(r) { data.length = last(); data.push(r.slice()); return sh; },
        deleteRow(r) { data.splice(r - 1, 1); },
        getRange(r0, c0, nr, nc) {
          nr = nr || 1; nc = nc || 1;
          const rng = {
            getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (data[r0 - 1 + i] || [])[c0 - 1 + j]; row.push(v === undefined || v === null ? '' : v); } o.push(row); } return o; },
            getValue() { return rng.getValues()[0][0]; },
            setValues(vals) { vals.forEach((row, i) => { while (data.length < r0 + i) data.push([]); row.forEach((v, j) => { data[r0 - 1 + i][c0 - 1 + j] = v; }); }); return rng; },
            setValue(v) { return rng.setValues([[v]]); },
            clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (data[r0 - 1 + i]) data[r0 - 1 + i][c0 - 1 + j] = ''; return rng; },
            setFontWeight() { return rng; }, setBackground() { return rng; }, setNumberFormat() { return rng; }
          };
          return rng;
        }
      };
      return sh;
    }
    const ss = {
      getId: () => 'local', getName: () => 'ARsitu Meta (lokal)', getUrl: () => '',
      getSheetByName: (n) => (state.sheets[n] ? sheetObj(n) : null),
      insertSheet: (n) => { state.sheets[n] = state.sheets[n] || []; return sheetObj(n); }
    };
    const b64 = {
      enc: (bytes) => { let s = ''; const u = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes.map(x => x & 255)); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); },
      dec: (str) => { const s = atob(str), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
    };
    const folder = (fid) => ({ getId: () => fid, createFolder: (n) => folder('folder_' + n.length), createFile: (blob) => { const id = 'file_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); fileStore.pending.push([id, { name: blob.name, mime: blob.mime, bytes: blob.bytes }]); state.files[id] = { name: blob.name, mime: blob.mime }; return { getId: () => id, getUrl: () => '' }; } });
    return {
      SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => { throw new Error('no UI'); } },
      PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in state.props ? state.props[k] : null), setProperty: (k, v) => { state.props[k] = String(v); }, deleteProperty: (k) => { delete state.props[k]; } }) },
      CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
      LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
      Utilities: {
        getUuid: () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()),
        base64Decode: (s) => b64.dec(s), base64Encode: (b) => b64.enc(b), base64EncodeWebSafe: (s) => btoa(String(s)).replace(/\+/g, '-').replace(/\//g, '_'),
        newBlob: (bytes, mime, name) => ({ bytes, mime, name, getBytes: () => bytes, getContentType: () => mime }),
        DigestAlgorithm: { SHA_256: 'sha256' }, computeDigest: (a, s) => String(s).split('').map(c => c.charCodeAt(0) & 127)
      },
      DriveApp: {
        createFolder: () => folder('folder_root'), getFolderById: (id) => folder(id),
        getFileById: (id) => { const f = state.files[id] || {}; return { getParents: () => ({ hasNext: () => false }), getName: () => f.name || '', getId: () => id, getBlob: () => ({ getBytes: () => fileStore.read(id), getContentType: () => f.mime || 'application/pdf' }) }; }
      },
      ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ s, setMimeType() { return this; } }) },
      HtmlService: { createHtmlOutput: (h) => ({ h, setTitle() { return this; } }) },
      ScriptApp: { getScriptId: () => '', getService: () => ({ getUrl: () => '' }) },
      UrlFetchApp: { fetch: () => { throw new Error('NO_NETWORK'); } },
      Logger: { log() {} }
    };
  }
  async function local(project) {
    const code = await connectorCode();
    let state = await MetaStore.get('projects', project.id);
    if (!state) state = { sheets: {}, props: {}, files: {} };
    const files = {};
    const fileStore = { pending: [], read: (id) => files[id] || new Uint8Array(0) };
    const lim = ARSITU.active('meta') ? { premium: true, records: 50000, projects: 999, members: 1 } : { premium: false, records: Number((ARSITU.config.free && ARSITU.config.free.meta && ARSITU.config.free.meta.records) || 300), projects: 1, members: 1 };
    const g = gas(state, fileStore), names = Object.keys(g);
    const src = code.replace('var LOCAL_MODE = false;', 'var LOCAL_MODE = true;').replace(/var LOCAL_LIMITS = \{[^}]*\};/, 'var LOCAL_LIMITS = ' + JSON.stringify(lim) + ';');
    const api = new Function(...names, src + '\n;return { handle: handle_, setup: siapkanKonektor };')(...names.map(n => g[n]));
    if (!state.props.FOLDER_ID) { api.setup(); await MetaStore.put('projects', project.id, state); }
    let queue = Promise.resolve();
    const call = (a, body) => {
      const run = async () => {
        if (a === 'fileGet') {
          const t = (state.sheets.referensi || []).find(r => r[0] === (body || {}).id), fid = t && t[21];
          if (fid && !files[fid]) { const f = await MetaStore.get('files', project.id + '/' + fid); if (f) files[fid] = f.bytes; }
        }
        const res = api.handle(Object.assign({ a }, body || {}));
        if (!res || res.ok === false) throw new Error((res && res.error) || 'LOCAL');
        if (!READ[a]) {
          for (const [id, f] of fileStore.pending.splice(0)) { files[id] = f.bytes; await MetaStore.put('files', project.id + '/' + id, f); }
          await MetaStore.put('projects', project.id, state);
        }
        return JSON.parse(JSON.stringify(res));
      };
      const p = queue.then(run, run); queue = p.catch(() => {}); return p;
    };
    return { kind: 'local', project, call, exportState: () => JSON.parse(JSON.stringify(state)) };
  }

  // ---------------------------------------------------------------- local project registry (this browser)
  const LKEY = 'arsitu.meta.local';
  const localList = () => { try { return JSON.parse(localStorage.getItem(LKEY) || '[]'); } catch (e) { return []; } };
  const saveList = (l) => { try { localStorage.setItem(LKEY, JSON.stringify(l)); } catch (e) { /* ignore */ } };
  async function createLocal(name, description) {
    const l = localList(), lim = ARSITU.active('meta') ? 999 : 1;
    if (l.length >= lim) throw new Error('LIMIT_PROJECTS');
    const p = { id: 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, description: description || '', created: new Date().toISOString(), role: 'owner', local: true };
    l.push(p); saveList(l); return p;
  }
  async function removeLocal(id) {
    saveList(localList().filter(p => p.id !== id));
    await MetaStore.del('projects', id);
    for (const k of await MetaStore.keys('files')) if (String(k).indexOf(id + '/') === 0) await MetaStore.del('files', k);
  }
  function renameLocal(id, fields) { const l = localList(), p = l.find(x => x.id === id); if (p) Object.assign(p, fields); saveList(l); return p; }
  // backup / restore of a whole local project (sheets, settings and full-text files)
  async function backupLocal(project) {
    const state = await MetaStore.get('projects', project.id) || {}, files = {};
    for (const k of await MetaStore.keys('files')) if (String(k).indexOf(project.id + '/') === 0) { const f = await MetaStore.get('files', k); files[String(k).split('/')[1]] = { name: f.name, mime: f.mime, data: gas({ sheets: {}, props: {}, files: {} }, {}).Utilities.base64Encode(f.bytes) }; }
    return { app: 'arsitu-meta-backup', version: 1, project: { name: project.name, description: project.description }, state, files, at: new Date().toISOString() };
  }
  async function restoreLocal(backup) {
    if (!backup || backup.app !== 'arsitu-meta-backup') throw new Error('BACKUP_INVALID');
    const p = await createLocal(backup.project.name + ' (' + L('dipulihkan', 'restored') + ')', backup.project.description);
    await MetaStore.put('projects', p.id, backup.state);
    const dec = gas({ sheets: {}, props: {}, files: {} }, {}).Utilities.base64Decode;
    for (const id of Object.keys(backup.files || {})) { const f = backup.files[id]; await MetaStore.put('files', p.id + '/' + id, { name: f.name, mime: f.mime, bytes: dec(f.data) }); }
    return p;
  }

  async function open(project) { return project.local ? local(project) : remote(project); }
  return { open, localList, createLocal, removeLocal, renameLocal, backupLocal, restoreLocal, _gas: gas };
})();
