// The app is saved as one complete, checked set of files. A new version replaces the old one only when every
// file has arrived and matches its fingerprint, so a half-published update can never break the app.
const FILES = {
  'index.html': '68e811c203d3d0c1',
  'css/app.css': 'ac323ac56a850dae',
  'js/app.js': 'd67062236a6bc162',
  'js/foods.js': 'b14981039cff3798',
  'js/parser.js': '03f028116413bf23',
  'js/nutrition.js': '4327fb49291231fd',
  'js/label.js': '0d90610993bd10cc',
  'js/ocr.js': 'a079d81045c0d44b',
  'js/ocr-worker.js': '63650f4b37fcce5e',
  'js/scan.js': 'c5f6305eb4f75df0',
  'js/store.js': '294825bba1bef861',
  'js/cloud.js': '8b857ac5435ecf28',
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
const READER = 'reader-paddle5-1';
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
  .then(keys => Promise.all(keys.filter(k => (k.startsWith('nutrilog-') && k !== CACHE) || (k.startsWith('reader-') && k !== READER)).map(k => caches.delete(k))))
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
