/*
 * ARsitu Meta: reference files. Parsers for RIS, PubMed/MEDLINE (.nbib, .txt), Web of Science plain text, BibTeX and
 * CSV/TSV exports (PubMed, Scopus, Covidence, Zotero, Excel), duplicate detection, study labels and RIS/CSV export.
 * A reference here uses the connector field names: judul, abstrak, penulis, tahun, jurnal, volume, isu, halaman,
 * doi, pmid, url, kata_kunci, jenis, bahasa.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MetaRefs = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var R = {};
  function clean(s) { return String(s === undefined || s === null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function year(s) { var m = /(1[89]\d\d|20\d\d|21\d\d)/.exec(String(s || '')); return m ? m[1] : ''; }
  R.normDoi = function (d) { d = String(d || '').trim().toLowerCase().replace(/^(https?:\/\/)?(dx\.)?doi\.org\//, '').replace(/^doi:\s*/, '').replace(/[\s.;,]+$/, ''); var m = /10\.\d{4,9}\/\S+/.exec(d); return m ? m[0] : ''; };
  function finish(r) {
    var o = { judul: clean(r.judul).replace(/\.$/, ''), abstrak: clean(r.abstrak), penulis: (r.authors || []).map(clean).filter(Boolean).join('; ') || clean(r.penulis), tahun: year(r.tahun), jurnal: clean(r.jurnal),
      volume: clean(r.volume), isu: clean(r.isu), halaman: clean(r.halaman), doi: R.normDoi(r.doi || ''), pmid: (/^\d{4,9}$/.test(clean(r.pmid)) ? clean(r.pmid) : ''), url: clean(r.url),
      kata_kunci: (r.keywords || []).map(clean).filter(Boolean).join('; ') || clean(r.kata_kunci), jenis: clean(r.jenis), bahasa: clean(r.bahasa) };
    if (!o.doi && o.url) o.doi = R.normDoi(o.url);
    return o;
  }

  // ---------------------------------------------------------------- RIS
  R.parseRIS = function (text) {
    var out = [], cur = null, last = null;
    String(text).replace(/\r/g, '').split('\n').forEach(function (line) {
      var m = /^([A-Z][A-Z0-9])\s{1,2}-\s?(.*)$/.exec(line);
      if (!m) { if (cur && last && line.trim()) cur._push(last, line.trim(), true); return; }
      var tag = m[1], val = m[2].trim();
      if (tag === 'TY') { cur = { authors: [], keywords: [], _push: push }; last = null; cur.jenis = val; return; }
      if (!cur) return;
      if (tag === 'ER') { out.push(finish(cur)); cur = null; return; }
      last = tag; cur._push(tag, val, false);
    });
    if (cur) out.push(finish(cur));
    function push(tag, val, cont) {
      var r = this;
      if (cont) { if (tag === 'AB' || tag === 'N2') r.abstrak = (r.abstrak || '') + ' ' + val; else if (tag === 'TI' || tag === 'T1') r.judul = (r.judul || '') + ' ' + val; return; }
      switch (tag) {
        case 'TI': case 'T1': r.judul = r.judul ? r.judul : val; break;
        case 'AB': case 'N2': r.abstrak = r.abstrak ? r.abstrak + ' ' + val : val; break;
        case 'AU': case 'A1': r.authors.push(val); break;
        case 'PY': case 'Y1': case 'DA': if (!r.tahun) r.tahun = val; break;
        case 'T2': case 'JF': case 'JO': case 'JA': case 'J2': if (!r.jurnal || tag === 'JF' || tag === 'T2') r.jurnal = r.jurnal && (tag === 'JA' || tag === 'J2') ? r.jurnal : val; break;
        case 'VL': r.volume = val; break; case 'IS': r.isu = val; break;
        case 'SP': r.halaman = val + (r.halaman && r.halaman.indexOf('-') === 0 ? r.halaman : ''); break; case 'EP': r.halaman = (r.halaman || '') + '-' + val; break;
        case 'DO': r.doi = val; break; case 'UR': case 'L2': if (!r.url) r.url = val; if (!r.doi && /doi\.org/.test(val)) r.doi = val; break;
        case 'KW': r.keywords.push(val); break; case 'LA': r.bahasa = val; break;
        case 'AN': case 'C1': if (/^\d{6,9}$/.test(val)) r.pmid = val; break;
        case 'M1': if (/^\d{6,9}$/.test(val) && !r.pmid) r.pmid = val; break;
      }
    }
    return out;
  };

  // ---------------------------------------------------------------- PubMed / MEDLINE (.nbib)
  R.parseMedline = function (text) {
    var out = [], cur = null, last = null;
    String(text).replace(/\r/g, '').split('\n').forEach(function (line) {
      var m = /^([A-Z]{2,4})\s*-\s(.*)$/.exec(line);
      if (!m) { if (cur && last && /^\s{4,}\S/.test(line)) add(last, line.trim(), true); return; }
      var tag = m[1], val = m[2];
      if (tag === 'PMID') { if (cur) out.push(finish(cur)); cur = { authors: [], keywords: [], pmid: val.trim() }; last = tag; return; }
      if (!cur) return;
      last = tag; add(tag, val.trim(), false);
    });
    if (cur) out.push(finish(cur));
    function add(tag, val, cont) {
      var r = cur;
      if (cont) { if (tag === 'AB') r.abstrak += ' ' + val; else if (tag === 'TI') r.judul += ' ' + val; else if (tag === 'JT') r.jurnal += ' ' + val; return; }
      switch (tag) {
        case 'TI': r.judul = val; break; case 'AB': r.abstrak = val; break;
        case 'FAU': r.fau = true; r.authors.push(val); break; case 'AU': if (!r.fau) r.authors.push(val); break;
        case 'DP': r.tahun = val; break; case 'JT': r.jurnal = val; break; case 'TA': if (!r.jurnal) r.jurnal = val; break;
        case 'VI': r.volume = val; break; case 'IP': r.isu = val; break; case 'PG': r.halaman = val; break;
        case 'LID': case 'AID': if (/\[doi\]/.test(val) && !r.doi) r.doi = val.replace(/\s*\[doi\]/, ''); break;
        case 'OT': case 'MH': r.keywords.push(val); break; case 'LA': r.bahasa = val; break; case 'PT': if (!r.jenis) r.jenis = val; break;
      }
    }
    return out;
  };

  // ---------------------------------------------------------------- Web of Science plain text
  R.parseWoS = function (text) {
    var out = [], cur = null, last = null;
    String(text).replace(/\r/g, '').split('\n').forEach(function (line) {
      var m = /^([A-Z][A-Z0-9])\s(.*)$/.exec(line);
      if (!m) { if (cur && last && /^\s{3}\S/.test(line)) add(last, line.trim(), true); return; }
      var tag = m[1], val = m[2].trim();
      if (tag === 'FN' || tag === 'VR' || tag === 'EF') return;
      if (tag === 'PT') { cur = { authors: [], keywords: [], jenis: val }; last = tag; return; }
      if (!cur) return;
      if (tag === 'ER') { out.push(finish(cur)); cur = null; return; }
      last = tag; add(tag, val, false);
    });
    function add(tag, val, cont) {
      var r = cur;
      switch (tag) {
        case 'TI': r.judul = cont ? r.judul + ' ' + val : val; break; case 'AB': r.abstrak = cont ? r.abstrak + ' ' + val : val; break;
        case 'AU': if (!r.af) r.authors.push(val); break; case 'AF': if (!cont) { r.af = true; r.authors = []; } r.authors.push(val); break;
        case 'SO': r.jurnal = cont ? r.jurnal + ' ' + val : val; break; case 'PY': r.tahun = val; break; case 'VL': r.volume = val; break; case 'IS': r.isu = val; break;
        case 'BP': r.halaman = val; break; case 'EP': r.halaman = (r.halaman || '') + '-' + val; break; case 'DI': r.doi = val; break; case 'PM': r.pmid = val; break;
        case 'DE': case 'ID': val.split(/;\s*/).forEach(function (k) { r.keywords.push(k); }); break; case 'LA': r.bahasa = val; break;
      }
    }
    return out;
  };

  // ---------------------------------------------------------------- BibTeX
  R.parseBibTeX = function (text) {
    var s = String(text), out = [], i = 0;
    while ((i = s.indexOf('@', i)) >= 0) {
      var m = /^@(\w+)\s*[{(]/.exec(s.slice(i)); if (!m) { i++; continue; }
      var type = m[1].toLowerCase(), start = i + m[0].length, depth = 1, j = start;
      while (j < s.length && depth > 0) { var c = s[j]; if (c === '{' || c === '(') depth++; else if (c === '}' || c === ')') depth--; j++; }
      var body = s.slice(start, j - 1); i = j;
      if (type === 'comment' || type === 'string' || type === 'preamble') continue;
      var fields = {}, comma = body.indexOf(','), rest = comma >= 0 ? body.slice(comma + 1) : '', k = 0;
      while (k < rest.length) {
        var fm = /^\s*([A-Za-z][\w-]*)\s*=\s*/.exec(rest.slice(k)); if (!fm) break;
        k += fm[0].length; var name = fm[1].toLowerCase(), val = '';
        if (rest[k] === '{') { var dp = 1, q = k + 1; while (q < rest.length && dp > 0) { if (rest[q] === '{') dp++; else if (rest[q] === '}') dp--; q++; } val = rest.slice(k + 1, q - 1); k = q; }
        else if (rest[k] === '"') { var q2 = k + 1; while (q2 < rest.length && !(rest[q2] === '"' && rest[q2 - 1] !== '\\')) q2++; val = rest.slice(k + 1, q2); k = q2 + 1; }
        else { var vm = /^[^,]*/.exec(rest.slice(k)); val = vm[0]; k += vm[0].length; }
        fields[name] = val.replace(/[{}]/g, '').replace(/\\&/g, '&').replace(/\s+/g, ' ').trim();
        var cm = /^\s*,/.exec(rest.slice(k)); if (cm) k += cm[0].length;
      }
      out.push(finish({ jenis: type, judul: fields.title, abstrak: fields.abstract, authors: (fields.author || '').split(/\s+and\s+/i), tahun: fields.year || fields.date, jurnal: fields.journal || fields.journaltitle || fields.booktitle,
        volume: fields.volume, isu: fields.number || fields.issue, halaman: (fields.pages || '').replace(/-+/, '-'), doi: fields.doi, url: fields.url, pmid: fields.pmid, keywords: (fields.keywords || '').split(/[;,]\s*/), bahasa: fields.language }));
    }
    return out;
  };

  // ---------------------------------------------------------------- CSV / TSV
  R.parseCSVRows = function (text) {
    text = String(text).replace(/^﻿/, '');
    var first = text.split('\n')[0] || '', delim = [',', ';', '\t'].map(function (d) { return [d, first.split(d).length]; }).sort(function (a, b) { return b[1] - a[1]; })[0][0];
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
      if (c === '"') q = true; else if (c === delim) { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (c !== '\r') cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  };
  var COLS = {
    judul: ['title', 'article title', 'document title', 'ti', 'judul'], abstrak: ['abstract', 'ab', 'abstrak'], penulis: ['authors', 'author', 'author full names', 'au', 'penulis', 'first author'],
    tahun: ['year', 'publication year', 'published year', 'py', 'pubdate', 'date', 'tahun', 'create date'], jurnal: ['source title', 'journal', 'journal/book', 'source', 'publication title', 'so', 'jurnal'],
    volume: ['volume', 'vl'], isu: ['issue', 'number', 'is'], halaman: ['pages', 'page', 'pg'], doi: ['doi', 'di'], pmid: ['pmid', 'pubmed id', 'pm', 'accession number'],
    url: ['link', 'url', 'ur'], kata_kunci: ['author keywords', 'keywords', 'manual tags', 'kw', 'de', 'kata kunci'], jenis: ['document type', 'item type', 'type', 'pt'], bahasa: ['language of original document', 'language', 'la']
  };
  R.parseCSV = function (text) {
    var rows = R.parseCSVRows(text); if (rows.length < 2) return [];
    var head = rows[0].map(function (h) { return clean(h).toLowerCase(); }), map = {};
    Object.keys(COLS).forEach(function (f) { for (var i = 0; i < COLS[f].length; i++) { var j = head.indexOf(COLS[f][i]); if (j >= 0) { map[f] = j; break; } } });
    var ps = head.indexOf('page start'), pe = head.indexOf('page end');
    if (map.judul === undefined) return [];
    return rows.slice(1).map(function (r) {
      var o = {}; Object.keys(map).forEach(function (f) { o[f] = r[map[f]]; });
      if (!o.halaman && ps >= 0) o.halaman = (r[ps] || '') + (r[pe] ? '-' + r[pe] : '');
      if (o.penulis && /;/.test(o.penulis) === false && /,\s*[A-Z]\w*,/.test(o.penulis)) o.penulis = o.penulis.replace(/,\s*/g, '; ');
      return finish(o);
    }).filter(function (o) { return o.judul; });
  };

  // detect the format of a file from its name and content
  R.detect = function (name, text) {
    var n = String(name || '').toLowerCase(), t = String(text || '').slice(0, 4000);
    if (/\.(bib|bibtex)$/.test(n) || /^\s*@\w+\s*\{/m.test(t)) return 'bibtex';
    if (/\.(nbib)$/.test(n) || /^PMID-\s/m.test(t)) return 'medline';
    if (/^FN (Clarivate|Thomson)/m.test(t) || (/^PT [A-Z]\s*$/m.test(t) && /^ER\s*$/m.test(t))) return 'wos';
    if (/^TY\s{1,2}-/m.test(t)) return 'ris';
    if (/\.(csv|tsv|txt)$/.test(n) || /[,;\t]/.test(t.split('\n')[0] || '')) return 'csv';
    return '';
  };
  R.parse = function (name, text) {
    var f = R.detect(name, text);
    var list = f === 'bibtex' ? R.parseBibTeX(text) : f === 'medline' ? R.parseMedline(text) : f === 'wos' ? R.parseWoS(text) : f === 'ris' ? R.parseRIS(text) : f === 'csv' ? R.parseCSV(text) : [];
    return { format: f, records: list.filter(function (r) { return r.judul || r.abstrak; }) };
  };

  // ---------------------------------------------------------------- duplicates
  R.normTitle = function (t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/<[^>]+>/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); };
  R.firstAuthor = function (p) { var a = String(p || '').split(/;|\band\b/)[0].trim(); if (!a) return ''; var s = a.indexOf(',') >= 0 ? a.split(',')[0] : a.split(/\s+/)[0]; return R.normTitle(s).replace(/\s+/g, ''); };
  function bigrams(s) { var m = {}; for (var i = 0; i < s.length - 1; i++) { var b = s.substr(i, 2); m[b] = (m[b] || 0) + 1; } return m; }
  R.dice = function (a, b) {
    if (a === b) return 1; if (a.length < 2 || b.length < 2) return 0;
    var A = bigrams(a), B = bigrams(b), inter = 0, na = 0, nb = 0, k;
    for (k in A) { na += A[k]; if (B[k]) inter += Math.min(A[k], B[k]); } for (k in B) nb += B[k];
    return 2 * inter / (na + nb);
  };
  // refs: [{ id, judul, penulis, tahun, doi, pmid, abstrak, tahap }]. Returns pairs { id, of, score, reason, sure }.
  // "of" is the record that is kept: the one already screened, then the one with an abstract, then the older one.
  R.findDuplicates = function (refs, opts) {
    opts = opts || {}; var th = opts.threshold || 0.92, pairs = [], dupOf = {};
    var list = refs.filter(function (r) { return r.tahap !== 'duplicate'; }).map(function (r, i) { return { r: r, i: i, t: R.normTitle(r.judul), a: R.firstAuthor(r.penulis), y: String(r.tahun || ''), doi: R.normDoi(r.doi), pmid: String(r.pmid || '') }; });
    function keep(a, b) {
      var sa = a.r.tahap && a.r.tahap !== 'ta' ? 2 : 0, sb = b.r.tahap && b.r.tahap !== 'ta' ? 2 : 0;
      sa += a.r.abstrak ? 1 : 0; sb += b.r.abstrak ? 1 : 0;
      sa += a.doi ? 0.5 : 0; sb += b.doi ? 0.5 : 0;
      if (sa === sb) return a.i > b.i ? [a, b] : [b, a]; // [duplicate, kept]; on a tie the record imported first is kept
      return sb > sa ? [a, b] : [b, a];
    }
    function mark(a, b, score, reason, sure) {
      if (dupOf[a.r.id] || dupOf[b.r.id]) return;
      var kd = keep(a, b); dupOf[kd[0].r.id] = kd[1].r.id;
      pairs.push({ id: kd[0].r.id, of: kd[1].r.id, score: score, reason: reason, sure: sure });
    }
    var byDoi = {}, byPmid = {}, byTitle = {};
    list.forEach(function (x) {
      if (x.doi) { if (byDoi[x.doi]) mark(x, byDoi[x.doi], 1, 'doi', true); else byDoi[x.doi] = x; }
      if (x.pmid) { if (byPmid[x.pmid]) mark(x, byPmid[x.pmid], 1, 'pmid', true); else byPmid[x.pmid] = x; }
    });
    list.forEach(function (x) {
      if (dupOf[x.r.id] || !x.t) return;
      var key = x.t + '|' + x.y, other = byTitle[key];
      if (other && (!x.doi || !other.doi || x.doi === other.doi)) mark(x, other, 1, 'title', true); else if (!other) byTitle[key] = x;
    });
    // fuzzy titles within the same year (or with a missing year)
    var blocks = {}; list.forEach(function (x) { if (!dupOf[x.r.id] && x.t.length > 15) (blocks[x.y || '?'] = blocks[x.y || '?'] || []).push(x); });
    Object.keys(blocks).forEach(function (y) {
      var b = blocks[y].concat(y !== '?' ? (blocks['?'] || []) : []);
      for (var i = 0; i < b.length; i++) for (var j = i + 1; j < b.length; j++) {
        var p = b[i], q = b[j]; if (dupOf[p.r.id] || dupOf[q.r.id] || p === q) continue;
        if (p.doi && q.doi && p.doi !== q.doi) continue;
        if (Math.abs(p.t.length - q.t.length) > 0.2 * Math.max(p.t.length, q.t.length)) continue;
        var s = R.dice(p.t, q.t);
        if (s >= th && (!p.a || !q.a || p.a === q.a)) mark(p, q, s, 'fuzzy', s >= 0.98 && p.a && p.a === q.a);
      }
    });
    return pairs;
  };

  // "Smith 2019" style labels, made unique with a, b, c
  R.label = function (r) { var a = String(r.penulis || '').split(/;/)[0].trim(), s = a.indexOf(',') >= 0 ? a.split(',')[0] : a.split(/\s+/)[0]; return (s || 'Anon') + ' ' + (r.tahun || 'n.d.'); };
  R.labels = function (refs) {
    var seen = {}, out = {};
    refs.forEach(function (r) { var l = r.label || R.label(r); (seen[l] = seen[l] || []).push(r.id); });
    Object.keys(seen).forEach(function (l) { var ids = seen[l]; ids.forEach(function (id, i) { out[id] = ids.length > 1 ? l + String.fromCharCode(97 + i) : l; }); });
    return out;
  };

  // ---------------------------------------------------------------- export
  R.toRIS = function (refs) {
    return refs.map(function (r) {
      var L = ['TY  - JOUR', 'TI  - ' + (r.judul || '')];
      String(r.penulis || '').split(/;\s*/).filter(Boolean).forEach(function (a) { L.push('AU  - ' + a); });
      if (r.tahun) L.push('PY  - ' + r.tahun); if (r.jurnal) L.push('T2  - ' + r.jurnal); if (r.volume) L.push('VL  - ' + r.volume); if (r.isu) L.push('IS  - ' + r.isu);
      if (r.halaman) { var p = String(r.halaman).split('-'); L.push('SP  - ' + p[0]); if (p[1]) L.push('EP  - ' + p[1]); }
      if (r.doi) L.push('DO  - ' + r.doi); if (r.pmid) L.push('AN  - ' + r.pmid); if (r.url) L.push('UR  - ' + r.url); if (r.abstrak) L.push('AB  - ' + r.abstrak);
      String(r.kata_kunci || '').split(/;\s*/).filter(Boolean).forEach(function (k) { L.push('KW  - ' + k); });
      L.push('ER  - '); return L.join('\r\n');
    }).join('\r\n\r\n') + '\r\n';
  };
  R.toCSV = function (rows, cols) {
    function q(v) { v = String(v === undefined || v === null ? '' : v); return /[",\n\r;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    return '﻿' + [cols.map(function (c) { return q(c[1]); }).join(',')].concat(rows.map(function (r) { return cols.map(function (c) { return q(typeof c[0] === 'function' ? c[0](r) : r[c[0]]); }).join(','); })).join('\r\n');
  };
  return R;
});
