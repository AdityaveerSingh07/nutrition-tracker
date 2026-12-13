// The app is saved as one complete, checked set of files. A new version replaces the old one only when every
// file has arrived and matches its fingerprint, so a half-published update can never break the app.
const FILES = {
  'index.html': '68e811c203d3d0c1',
  'css/app.css': '94ca615f078d4388',
  'js/app.js': '0c385bbc15760bbc',
  'js/foods.js': 'b14981039cff3798',
  'js/parser.js': '03f028116413bf23',
  'js/nutrition.js': '1d945d93dd124703',
  'js/label.js': 'ed0d407cf91247fc',
  'js/scan.js': '80784a839d356eb0',
  'js/store.js': '4f03a9773fd9186d',
  'js/cloud.js': '46d3a970131b0c39',
  'js/motion.js': '3bb54832abef79c5',
  'js/products.js': '90504857c2bf97f0',
  'data/products.json': '003536ab0317f6ed',
  'js/cloud-config.js': 'a7f17650069d78d6',
  'fonts/manrope.woff2': '8c2def024c1bf31a',
  'manifest.webmanifest': '91923e31df8c7a6b',
  'icons/icon-192.png': '4e3a68efc80e5489',
  'icons/apple-touch-icon.png': '91a8f08becedd671',
};
const CACHE = 'nutrilog-' + Object.values(FILES).join('').replace(/(..)\w{14}/g, '$1');
// The label reader is large and never changes, so it is kept separately and only fetched when first used.
const READER = 'reader-7.0.0';
const here = new URL('./', location).href;

async function fetchChecked(file) {
  // The query string skips any out-of-date copy held between GitHub and the browser.
  const res = await fetch(`${file}?v=${FILES[file]}`, { cache: 'reload' });
  const body = await res.arrayBuffer();
  const sum = [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
  if (!res.ok || sum !== FILES[file]) throw new Error(`${file} is not ready`);
  return new Response(body, { headers: { 'Content-Type': res.headers.get('Content-Type') } });
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const all = await Promise.all(Object.keys(FILES).map(async f => [f, await fetchChecked(f)]));
  const cache = await caches.open(CACHE);
  await Promise.all(all.map(([f, r]) => cache.put(f, r)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k.startsWith('nutrilog-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const { request } = e, url = request.url.split(/[?#]/)[0];
  if (request.method !== 'GET' || !url.startsWith(here)) return;
  const file = url.slice(here.length) || 'index.html';
  if (file.startsWith('vendor/')) {
    e.respondWith(caches.open(READER).then(async c => {
      const hit = await c.match(url);
      if (hit) return hit;
      const res = await fetch(request), copy = res.clone();
      if (res.ok && (await res.clone().arrayBuffer()).byteLength) await c.put(url, copy).catch(() => {});
      return res;
    }));
  } else if (Object.hasOwn(FILES, file)) e.respondWith(caches.open(CACHE).then(c => c.match(file)).then(r => r || fetch(request)));
});
