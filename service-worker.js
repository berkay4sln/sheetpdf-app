/* WorkFlow SheetPDF App — çevrimdışı önbellek */
const CACHE = 'wfs-sheetpdf-v2';

const LOCAL = [
  './index.html',
  './styles.css',
  './i18n.js',
  './templates.js',
  './pdf-engine.js',
  './app.js',
  './manifest.json',
  './icon.svg',
  './Quick_Start_Setup_Guide.html'
];

const CDN = [
  'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',
  'https://cdn.jsdelivr.net/npm/jspdf-autotable@3.8.2/dist/jspdf.plugin.autotable.min.js'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(LOCAL.map(url => cache.add(url).catch(() => null)));
    await Promise.all(CDN.map(url =>
      fetch(url, { mode: 'no-cors' }).then(res => cache.put(url, res)).catch(() => null)
    ));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const sameOrigin = new URL(req.url).origin === self.location.origin;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (sameOrigin) {
      /* Kendi dosyalarımız: önce ağ (güncellemeler hemen gelsin), çevrimdışıysa önbellek */
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone()).catch(() => null);
        return res;
      } catch (err) {
        const cached = await cache.match(req, { ignoreSearch: true });
        if (cached) return cached;
        if (req.mode === 'navigate') {
          const fallback = await cache.match('./index.html');
          if (fallback) return fallback;
        }
        throw err;
      }
    }
    /* CDN kütüphaneleri: sürüm adres içinde sabit olduğu için önbellekten */
    const cached = await cache.match(req);
    if (cached) return cached;
    const res = await fetch(req);
    if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()).catch(() => null);
    return res;
  })());
});
