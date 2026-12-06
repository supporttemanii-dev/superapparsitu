/* ARsitu Collect service worker: the app shell works offline; answers wait in IndexedDB (see js/api.js). */
const CACHE = 'arsitu-collect-v1.1.2';
const SHELL = ['./', 'index.html', 'manifest.json', 'css/collect.css', 'js/ui.js', 'js/store.js', 'js/engine.js', 'js/templates.js', 'js/renderer.js', 'js/builder.js', 'js/api.js', 'js/installer.js', 'js/data.js', 'js/dashboard.js', 'js/app.js',
  '../config.js', '../assets/js/arsitu.js', '../assets/css/arsitu.css', '../assets/img/logo-lambang.png', '../assets/img/logo-bertumpuk.png', '../assets/img/logo-utama.png', '../assets/img/favicon-32.png', '../assets/img/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k.indexOf('arsitu-collect') === 0).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;                       // API calls (POST) always go to the network
  if (u.origin !== location.origin) {                           // fonts & libraries: cache after first use
    if (/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(u.host)) e.respondWith(caches.open(CACHE).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }))));
    return;
  }
  // own files: network first (fresh after a deploy), cache when offline or slow (4 s)
  e.respondWith(new Promise(resolve => {
    let done = false;
    const fromCache = () => caches.match(e.request, { ignoreSearch: true }).then(hit => { if (!done && hit) { done = true; resolve(hit); } return hit; });
    const t = setTimeout(fromCache, 4000);
    fetch(e.request).then(r => { clearTimeout(t); if (r.ok) caches.open(CACHE).then(c => c.put(e.request, r.clone())); if (!done) { done = true; resolve(r); } })
      .catch(() => { clearTimeout(t); fromCache().then(hit => { if (!done) { done = true; resolve(hit || caches.match('index.html')); } }); });
  }));
});
