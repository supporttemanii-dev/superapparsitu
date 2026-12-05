#!/usr/bin/env node
// Builds the stand-alone website q/index.html (one self-contained file) from src/ + web/backend-web.js.
// The page reads its settings from config.js next to it (Google Client ID, server URL, free-plan limits).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const version = require(path.join(ROOT, 'package.json')).version;
const shared = require(path.join(ROOT, '..', 'shared-build.js'));
const OUT = path.join(ROOT, '..', '..', 'q', 'index.html');

function build() {
  shared.syncDiagram();
  require('./build-samples').build();
  let html = fs.readFileSync(path.join(SRC, 'Index.html'), 'utf8');
  html = html.replace(/<!-- include:([A-Za-z0-9_.]+) -->/g, (m, name) => {
    const code = fs.readFileSync(path.join(SRC, name), 'utf8');
    if (/\.css$/.test(name)) return code;
    if (/<\/script/i.test(code)) throw new Error(name + ' contains </script>');
    return '<script>\n' + code + '\n</script>';
  });
  const head = shared.head('q', 'ARsitu Q', 'ARsitu Q — analisis data kualitatif untuk penelitian kesehatan dan sosial: coding, kueri, matriks, reliabilitas antar-coder, visualisasi, laporan COREQ, REFI-QDA. Bahasa Indonesia & English.') + '\n  <meta name="generator" content="ARsitu Q ' + version + '">';
  html = html.replace('<!-- head -->', head);
  html = html.replace('</style>', shared.CSS + '</style>');
  const backend = fs.readFileSync(path.join(__dirname, 'backend-web.js'), 'utf8');
  html = html.replace('<!-- backend -->', shared.bridge('q', version) + '<script>\n' + backend + '\n</script>');
  html = '<!-- Built by web/build-web.js from src/ — edit the sources, then run: npm run build -->\n' + html;
  return html;
}
module.exports = { build, OUT };
if (require.main === module) {
  const html = build();
  fs.writeFileSync(OUT, html);
  console.log('Wrote ../q/index.html (' + Math.round(html.length / 1024) + ' KB)');
}
