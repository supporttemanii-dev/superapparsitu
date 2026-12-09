#!/usr/bin/env node
// Local development server: serves the website and runs server/Kode.gs (central), server/Konektor.gs
// (one Collect data connector per /mock/konektor/<n>) and server/KonektorMeta.gs (one Meta connector per /mock/meta/<n>)
// in memory, so the whole app can be tried without Google.
//   node dev/server.js            -> http://localhost:8080  (config: dev/config.dev.js is injected automatically)
// Email codes (registration, password reset) are printed in this terminal instead of being emailed.
// Google sign-in is not available locally; use email + password.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadScript, resp } = require('./gas-mock');

const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 8080;
const ORIGIN = 'http://localhost:' + PORT;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.csv': 'text/csv; charset=utf-8', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.vtt': 'text/vtt' };

const central = loadScript(path.join(ROOT, 'server', 'Kode.gs'), {
  replace: [["var ADMIN_EMAILS = '';", "var ADMIN_EMAILS = 'admin@arsitu.test';"], ["var APP_URL = '';", "var APP_URL = '" + ORIGIN + "/';"]],
  urlFetch: () => { throw new Error('No outside network in the dev server'); },
  onMail: (m) => console.log('\n[email ke ' + m.to + '] ' + m.subject + '\n')
});
central.ctx.setup();
// sample payment links point back to the dev server so the "buy" flow can be tried
const konektors = {};
function konektor(n) {
  if (!konektors[n]) {
    konektors[n] = loadScript(path.join(ROOT, 'server', 'Konektor.gs'), {
      replace: [["var CENTRAL_URL = '';", "var CENTRAL_URL = '" + ORIGIN + "/mock/central';"]],
      selfUrl: ORIGIN + '/mock/konektor/' + n,
      urlFetch: (url, o) => resp(200, JSON.stringify(central.post(JSON.parse(o.payload))))
    });
    konektors[n].ctx.siapkanKonektor();
  }
  return konektors[n];
}

const metas = {};
function meta(n) {
  if (!metas[n]) {
    metas[n] = loadScript(path.join(ROOT, 'server', 'KonektorMeta.gs'), {
      name: 'meta' + n,
      replace: [["var CENTRAL_URL = '';", "var CENTRAL_URL = '" + ORIGIN + "/mock/central';"]],
      selfUrl: ORIGIN + '/mock/meta/' + n,
      urlFetch: (url, o) => resp(200, JSON.stringify(central.post(JSON.parse(o.payload))))
    });
  }
  return metas[n];
}

function send(res, code, body, type) { res.writeHead(code, { 'Content-Type': type || 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }); res.end(body); }
const server = http.createServer((req, res) => {
  const u = new URL(req.url, ORIGIN);
  if (req.method === 'OPTIONS') return send(res, 204, '');
  if (u.pathname.startsWith('/mock/')) {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      try {
        const params = Object.fromEntries(u.searchParams);
        let target;
        if (u.pathname === '/mock/central') target = central;
        else if (/^\/mock\/konektor\/\w+$/.test(u.pathname)) target = konektor(u.pathname.split('/').pop());
        else if (/^\/mock\/meta\/\w+$/.test(u.pathname)) target = meta(u.pathname.split('/').pop());
        else return send(res, 404, '{"ok":false}');
        const r = req.method === 'POST' ? target.ctx.doPost({ parameter: params, postData: { contents: body } }) : target.ctx.doGet({ parameter: params });
        send(res, 200, r.s);
      } catch (e) { console.error(e); send(res, 500, JSON.stringify({ ok: false, error: String(e.message || e) })); }
    });
    return;
  }
  // dev helper: give a module to an account, e.g. /mock/grant?email=a@b.c&mod=all&months=1
  if (u.pathname === '/mock-grant') { central.ctx.beriAkses(u.searchParams.get('email'), u.searchParams.get('mod') || 'all', Number(u.searchParams.get('months')) || 1); return send(res, 200, '{"ok":true}'); }
  // dev helper: simulate a Mayar payment, e.g. /mock-pay?email=a@b.c&product=ARsitu%20Stats%206%20bulan&amount=149000
  if (u.pathname === '/mock-pay') {
    const id = 'DEV' + Date.now();
    const r = central.post({ event: 'payment.received', data: { id, customerEmail: u.searchParams.get('email'), amount: Number(u.searchParams.get('amount')) || 0, productName: u.searchParams.get('product') || '' } }, { a: 'mayar', key: central.props.WEBHOOK_KEY });
    return send(res, 200, JSON.stringify(r));
  }
  let p = decodeURIComponent(u.pathname);
  if (p === '/config.js') return send(res, 200, fs.readFileSync(path.join(__dirname, 'config.dev.js'), 'utf8').replace(/__ORIGIN__/g, ORIGIN), MIME['.js']);
  let file = path.join(ROOT, p);
  if (!file.startsWith(ROOT)) return send(res, 403, 'forbidden', 'text/plain');
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) return send(res, 404, 'Not found', 'text/plain');
  send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
});
server.listen(PORT, () => {
  console.log('ARsitu dev server: ' + ORIGIN);
  console.log('  Server pusat tiruan : ' + ORIGIN + '/mock/central');
  console.log('  Konektor tiruan     : ' + ORIGIN + '/mock/konektor/1  (ganti angka untuk proyek lain)');
  console.log('  Konektor Meta       : ' + ORIGIN + '/mock/meta/1  (ganti angka untuk review lain)');
  console.log('  Beri langganan      : ' + ORIGIN + '/mock-grant?email=<email>&mod=all&months=1');
  console.log('  Pembayaran tiruan   : ' + ORIGIN + '/mock-pay?email=<email>&product=ARsitu%20Stats%206%20bulan&amount=149000');
  console.log('  Admin               : admin@arsitu.test (daftar dengan email ini untuk melihat tab Admin)');
});
module.exports = { central, konektor, meta };
