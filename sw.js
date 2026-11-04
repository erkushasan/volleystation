// VoleyStat çevrimdışı önbellek.
// Sayfa (HTML): önce internetten güncelini dener (en çok 3 sn), olmazsa önbellekten açar.
// Diğer dosyalar (ikon, manifest): önce önbellek, arka planda güncelle.
const CACHE = 'voleystat-v4';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === 'navigate' || /\.html?$|\/$/.test(new URL(req.url).pathname);
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, {ignoreSearch: true});
    const net = fetch(req).then(r => { if (r && r.ok) c.put(req, r.clone()); return r; });
    net.catch(() => {});   // çevrimdışıyken arka plan güncellemesi sessizce başarısız olsun
    if (!isPage) return hit || net.catch(() => hit);
    const timeout = new Promise(res => setTimeout(() => res(null), 3000));
    try { const r = await Promise.race([net, timeout]); if (r) return r; } catch (err) {}
    return hit || net;
  }));
});
