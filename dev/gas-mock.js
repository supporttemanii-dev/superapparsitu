// In-memory stand-ins for the Google Apps Script services, enough to run server/Kode.gs (central server)
// server/Konektor.gs (Collect data connector) and server/KonektorMeta.gs (Meta data connector) under Node for tests and for the local dev server.
'use strict';
const fs = require('fs');
const crypto = require('crypto');
const vm = require('vm');

function colIdx(a) { let n = 0; for (const ch of a) n = n * 26 + ch.charCodeAt(0) - 64; return n; }

function makeSpreadsheet(name) {
  const sheets = {}, order = [];
  const id = 'ss_' + crypto.randomBytes(5).toString('hex');
  function Sheet(sname) {
    const data = [];
    const s = {
      _data: data,
      getName: () => sname,
      setName: (n) => { if (n !== sname) { if (sheets[n]) throw new Error('exists'); delete sheets[sname]; sname = n; sheets[n] = s; } return s; },
      getLastRow: () => { for (let i = data.length - 1; i >= 0; i--) if ((data[i] || []).some(v => v !== '' && v !== undefined && v !== null)) return i + 1; return 0; },
      getLastColumn: () => data.reduce((m, r) => { let k = 0; (r || []).forEach((v, j) => { if (v !== '' && v !== undefined && v !== null) k = j + 1; }); return Math.max(m, k); }, 0),
      getMaxRows: () => Math.max(1000, data.length),
      appendRow: (r) => { const at = s.getLastRow(); data.length = at; data.push(r.slice()); return s; },
      deleteRow: (r) => { data.splice(r - 1, 1); },
      setFrozenRows() {}, setColumnWidths() {}, hideColumns() {}, clear() { data.length = 0; },
      getRange(a, c, nr, nc) {
        let r0, c0, rows, cols, colOnly = false;
        if (typeof a === 'string') {
          const m = /^([A-Z]+)(\d*)(?::([A-Z]+)(\d*))?$/.exec(a);
          c0 = colIdx(m[1]); r0 = m[2] ? +m[2] : 1; const c1 = m[3] ? colIdx(m[3]) : c0;
          const r1 = m[4] ? +m[4] : (m[2] ? r0 : Math.max(1, data.length));
          colOnly = !m[2]; rows = r1 - r0 + 1; cols = c1 - c0 + 1;
        } else { r0 = a; c0 = c; rows = nr || 1; cols = nc || 1; }
        const rng = {
          getValues: () => { const o = []; for (let i = 0; i < rows; i++) { const row = []; for (let j = 0; j < cols; j++) { const v = (data[r0 - 1 + i] || [])[c0 - 1 + j]; row.push(v === undefined || v === null ? '' : v); } o.push(row); } return o; },
          getValue: () => rng.getValues()[0][0],
          setValues: (vals) => { vals.forEach((row, i) => { while (data.length < r0 + i) data.push([]); row.forEach((v, j) => { data[r0 - 1 + i][c0 - 1 + j] = v; }); }); return rng; },
          setValue: (v) => rng.setValues([[v]]),
          clearContent: () => { for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) if (data[r0 - 1 + i]) data[r0 - 1 + i][c0 - 1 + j] = ''; return rng; },
          setFormulas: () => rng, setFormula: () => rng, setFontWeight: () => rng, setFontSize: () => rng, setBackground: () => rng, setNumberFormat: () => rng,
          createTextFinder: (txt) => {
            let mc = true, ent = false;
            const f = {
              matchEntireCell: (b) => { ent = b; return f; }, matchCase: (b) => { mc = b; return f; },
              findNext: () => {
                const rEnd = colOnly ? data.length : r0 - 1 + rows;
                for (let i = r0 - 1; i < rEnd; i++) for (let j = c0 - 1; j < c0 - 1 + cols; j++) {
                  const v = String((data[i] || [])[j] ?? ''); const x = mc ? v : v.toLowerCase(), y = mc ? String(txt) : String(txt).toLowerCase();
                  if (ent ? x === y : x.includes(y)) return { getRow: () => i + 1 };
                }
                return null;
              }
            };
            return f;
          }
        };
        return rng;
      },
      createTextFinder: (txt) => s.getRange('A:Z').createTextFinder(txt)
    };
    return s;
  }
  const ss = {
    _sheets: sheets,
    getId: () => id, getName: () => name, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id,
    getSheetByName: (n) => sheets[n] || null,
    insertSheet: (n) => { sheets[n] = Sheet(n); order.push(n); return sheets[n]; },
    setActiveSheet() {}
  };
  return ss;
}

// Load one .gs file in its own context. `urlFetch(url, opts)` handles UrlFetchApp calls.
function loadScript(file, opts) {
  opts = opts || {};
  const ss = opts.spreadsheet || makeSpreadsheet(opts.name || 'ARsitu');
  const props = {}, cache = {}, mails = opts.mails || [], files = [];
  const blob = (bytes, mime, nm) => ({ getDataAsString: () => Buffer.from(bytes).toString('utf8'), getBytes: () => bytes, mime, name: nm });
  const folder = (fid) => ({ getId: () => fid, createFile: (b) => { const f = { id: 'file_' + files.length, name: b.name, mime: b.mime, size: (b.getBytes() || []).length, bytes: b.getBytes() }; files.push(f); return { getUrl: () => 'https://drive.google.com/file/d/' + f.id, getId: () => f.id }; }, createFolder: (n) => folder('fold_' + n.length + '_' + files.length) });
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, getUi: () => { throw new Error('no UI'); } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: (k) => { delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: (k) => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: (k) => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' },
      computeDigest: (alg, s) => [...crypto.createHash('sha256').update(String(s)).digest()].map((b) => (b > 127 ? b - 256 : b)),
      base64EncodeWebSafe: (s) => Buffer.from(typeof s === 'string' ? Buffer.from(s, 'utf8') : Buffer.from(s.map((b) => b & 255))).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64DecodeWebSafe: (s) => [...Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')],
      base64Decode: (s) => [...Buffer.from(s, 'base64')],
      base64Encode: (b) => Buffer.from((b || []).map((x) => x & 255)).toString('base64'),
      formatDate: (d, tz, f) => { const x = new Date(d), M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']; return f.replace('yyyy', x.getFullYear()).replace('MMM', M[x.getMonth()]).replace(/\bd\b/, x.getDate()); },
      newBlob: blob,
      computeHmacSha256Signature: (v, k) => [...crypto.createHmac('sha256', k).update(v).digest()].map((b) => (b > 127 ? b - 256 : b))
    },
    UrlFetchApp: { fetch: (url, o) => opts.urlFetch(url, o || {}) },
    MailApp: { sendEmail: (m) => { mails.push(m); if (opts.onMail) opts.onMail(m); } },
    DriveApp: {
      getFileById: (id) => {
        const f = files.find((x) => x.id === id);
        return { getParents: () => ({ hasNext: () => false }), getName: () => (f ? f.name : ''), getId: () => id,
          getBlob: () => ({ getBytes: () => (f ? f.bytes : []), getContentType: () => (f ? f.mime : 'application/octet-stream') }) };
      },
      createFolder: (n) => folder('fold_root'), getFolderById: (fid) => folder(fid)
    },
    ContentService: { MimeType: { JSON: 'json', JAVASCRIPT: 'js' }, createTextOutput: (s) => ({ s, setMimeType() { return this; } }) },
    HtmlService: { createHtmlOutput: (h) => ({ html: h, setWidth() { return this; }, setHeight() { return this; }, setTitle() { return this; } }) },
    ScriptApp: { getScriptId: () => 'script_' + (opts.name || 'x'), getService: () => ({ getUrl: () => opts.selfUrl || 'https://script.google.com/macros/s/X/exec' }) },
    Logger: { log: (m) => { if (opts.verbose) console.log('[gs]', m); } },
    console
  };
  vm.createContext(ctx);
  let code = fs.readFileSync(file, 'utf8');
  (opts.replace || []).forEach(([a, b]) => { code = code.replace(a, b); });
  vm.runInContext(code, ctx, { filename: file });
  const post = (body, params) => JSON.parse(ctx.doPost({ parameter: params || {}, postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).s);
  const get = (params) => JSON.parse(ctx.doGet({ parameter: params || {} }).s);
  return { ctx, ss, props, cache, mails, files, post, get };
}

// A fake HTTP response object for UrlFetchApp
function resp(code, text) { return { getResponseCode: () => code, getContentText: () => text }; }

module.exports = { makeSpreadsheet, loadScript, resp };
