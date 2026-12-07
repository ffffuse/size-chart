const prefix = 'size-chart:' + self.registration.scope + ':';
const cacheName = prefix + 'v2';
const shell = [
  './index.html',
  './styles.css',
  './app.js',
  './model.js',
  './inter.woff2',
  './noto-sans-thai.woff2',
];
const assets = new Set(shell.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  url.search = '';
  const page = request.mode === 'navigate' && (
    url.href === self.registration.scope ||
    url.href === new URL('./index.html', self.registration.scope).href
  );
  if (!page && !assets.has(request.url)) return;

  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(page ? './index.html' : request);
    return cached ?? fetch(request);
  })());
});
