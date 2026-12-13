// Network first (so updates arrive straight away), cached copy when offline or slow.
const CACHE = 'nutrilog-v2';
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/foods.js', 'js/parser.js', 'js/nutrition.js', 'js/store.js', 'js/cloud.js', 'js/cloud-config.js', 'fonts/manrope.woff2', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('nutrilog-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  const cached = () => caches.match(request, { ignoreSearch: true }).then(r => r || (request.mode === 'navigate' ? caches.match('./') : undefined));
  const network = fetch(request).then(async res => {
    if (res.ok) { const copy = res.clone(); await caches.open(CACHE).then(c => c.put(request, copy)).catch(() => {}); }
    return res;
  });
  const slow = new Promise(r => setTimeout(r, 2500)).then(cached);
  e.waitUntil(network.catch(() => {}));
  e.respondWith(Promise.race([network, slow.then(r => r || network)]).catch(() => cached().then(r => r || Response.error())));
});
