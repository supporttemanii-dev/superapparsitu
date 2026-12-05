#!/usr/bin/env node
// Builds the stand-alone website: stats/index.html (one self-contained file) from src/ + web/backend-web.js.
// The page reads its settings from config.js next to it (Google Client ID).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');
const version = require(path.join(ROOT, 'package.json')).version;
const shared = require(path.join(ROOT, '..', 'shared-build.js'));
const OUT = path.join(ROOT, '..', '..', 'stats', 'index.html');

function build() {
  shared.syncDiagram();
  require('./build-samples').build();
let html = fs.readFileSync(path.join(SRC, 'Index.html'), 'utf8');
if (/<\?(?!!=\s*include)/.test(html)) throw new Error('Unsupported template tag in Index.html');
html = html.replace(/<\?!=\s*include\('([A-Za-z0-9_]+)'\);?\s*\?>/g, (m, name) => fs.readFileSync(path.join(SRC, name + '.html'), 'utf8'));


const head = shared.head('stats', 'ARsitu Stats', 'ARsitu Stats — analisis data kuantitatif untuk penelitian kesehatan dan sosial: uji t, ANOVA, chi-square, OR/RR, uji diagnostik, ROC, regresi, Kaplan-Meier, peta. Bahasa Indonesia & English.') + '\n  <meta name="generator" content="ARsitu Stats ' + version + '">';
html = html.replace('<base target="_top">', head);
html = html.replace('</style>', shared.CSS + '</style>');

const backend = fs.readFileSync(path.join(__dirname, 'backend-web.js'), 'utf8');
const inject = shared.bridge('stats', version) + '<script>\n' + backend + '\n</script>\n';
html = html.replace('<script>document.getElementById', inject + '<script>document.getElementById');
html = '<!-- Built by web/build-web.js from src/ — edit the sources, then run: npm run build:web -->\n' + html;
return html;
}
module.exports = { build, OUT };
if (require.main === module) {
  const html = build();
  fs.writeFileSync(OUT, html);
  console.log('Wrote ../stats/index.html (' + Math.round(html.length / 1024) + ' KB)');
}
