// Shared pieces for building ARsitu Stats and ARsitu Q into the website (stats/index.html, q/index.html).
// Both pages read the one site-wide config.js (window.ARSITU_CONFIG) and the single sign-on client assets/js/arsitu.js.
'use strict';

function head(mod, title, description) {
  return [
    '<meta name="description" content="' + description + '">',
    '<meta property="og:title" content="' + title + '">',
    '<meta property="og:image" content="../assets/img/logo-utama.png">',
    '<meta name="theme-color" content="#0B4F52">',
    '<link rel="icon" type="image/png" sizes="32x32" href="../assets/img/favicon-32.png">',
    '<link rel="icon" type="image/svg+xml" href="../assets/img/favicon.svg">',
    '<link rel="apple-touch-icon" href="../assets/img/apple-touch-icon.png">',
    '<link rel="manifest" href="../manifest.json">',
    '<link rel="stylesheet" href="../assets/css/arsitu.css">'
  ].join('\n  ');
}

// window.PRIMAJANA_CONFIG is the settings object the module code was written for; it is filled from ARSITU_CONFIG.
function bridge(mod, version) {
  const map = mod === 'stats'
    ? "{ googleClientId: C.googleClientId || '', serverUrl: C.serverUrl || '', freeRows: Number(F.rows) || 30, doi: (C.stats && C.stats.doi) || C.doi || '', zenodo: C.zenodoUrl || '', publicUrl: base + 'stats/', version: " + JSON.stringify(version) + ' }'
    : "{ googleClientId: C.googleClientId || '', serverUrl: C.serverUrl || '', freeLimits: { projects: Number(F.projects) || 1, sources: Number(F.sources) || 3, words: Number(F.words) || 10000, mediaMinutes: Number(F.mediaMinutes) || 10 }, doi: (C.q && C.q.doi) || C.doi || '', zenodo: C.zenodoUrl || '', publicUrl: base + 'q/', version: " + JSON.stringify(version) + ' }';
  return '<script src="../config.js"></script>\n<script>\n(function () {\n  var C = window.ARSITU_CONFIG || {}, F = (C.free && C.free.' + mod + ') || {}, base = C.publicUrl || \'https://arsitu.id/\';\n' +
    '  window.PRIMAJANA_CONFIG = ' + map + ';\n})();\n</script>\n<script src="../assets/js/arsitu.js"></script>\n' +
    // ARsitu module switcher in the top bar
    "<script>\ndocument.addEventListener('DOMContentLoaded', function () { try { var b = document.querySelector('.topbar .brand'); if (b && window.ARSITU) { b.parentNode.insertBefore(window.ARSITU.moduleMenu('" + mod + "'), b.nextSibling); b.style.cursor = 'pointer'; b.title = 'ARsitu'; b.addEventListener('click', function () { location.href = '../'; }); } if (window.ARSITU && window.ARSITU.tutorialAuto) window.ARSITU.tutorialAuto('" + mod + "', '.welcome', '.welcome-head'); } catch (e) { /* ignore */ } });\n</script>\n";
}

// Brand additions appended to the module stylesheet (Pedoman Identitas Logo ARsitu v1.0)
const CSS = `
  /* ---- ARsitu identity ---- */
  :root { --font: 'Inter', 'Segoe UI', 'Helvetica Neue', Arial, sans-serif; }
  h1, h2, h3, .welcome h2, .opt-head h2 { font-family: 'Sora', var(--font); letter-spacing: -.01em; }
  .ars-tile { display: inline-grid; place-items: center; width: 100%; height: 100%; background: #fff; border-radius: 24%; box-shadow: inset 0 0 0 1px rgba(11, 79, 82, .12); }
  .logo .ars-tile svg.ars-sym, .ars-tile svg.ars-sym { width: 74%; height: 74%; display: block; }
  .brand-name .ars-wm { font-family: 'Sora', var(--font); font-size: 17px; letter-spacing: -.01em; }
  .brand-name .ars-wm b { font-weight: 600; }
  .brand-name .ars-wm span { font-weight: 300; }
  .brand-name .ars-mod { font-family: 'Sora', var(--font); font-weight: 600; color: #F2D9A9; }
  .topbar .ars-switch { flex: none; }
  .topbar .ars-switch-btn { background: transparent; border: 1px solid rgba(255, 255, 255, .28); color: #fff; border-radius: 8px; width: 30px; height: 30px; display: grid; place-items: center; cursor: pointer; padding: 0; }
  .topbar .ars-switch-btn:hover { background: rgba(255, 255, 255, .12); }
  .topbar .ars-switch-btn svg { width: 15px; height: 15px; }
  .ars-switch-menu { color: var(--ink); }
`;

// The interactive diagram canvas (modules/shared/diagram.js) is copied into both modules before each build:
// modules/stats/src/Diagram.html (Apps Script include) and modules/q/src/Diagram.js.
function syncDiagram() {
  const fs = require('fs'), path = require('path');
  const src = fs.readFileSync(path.join(__dirname, 'shared', 'diagram.js'), 'utf8');
  if (/<\/script/i.test(src)) throw new Error('diagram.js contains </script>');
  const note = '/* Generated from modules/shared/diagram.js by modules/shared-build.js. Edit that file. */\n';
  fs.writeFileSync(path.join(__dirname, 'stats', 'src', 'Diagram.html'), '<script>\n' + note + src + '</script>\n');
  fs.writeFileSync(path.join(__dirname, 'q', 'src', 'Diagram.js'), note + src);
}

module.exports = { head, bridge, CSS, syncDiagram };
