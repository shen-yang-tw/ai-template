/* 酷酷窩原型 Service Worker：版本化快取 app shell 與站內資產；跨來源（OpenRouter）直接放行。 */
const VERSION = 'kw-stage2-v2';
const PRECACHE = [
  './',
  './manifest.webmanifest',
  './assets/room.webp',
  './assets/sprite.webp',
  './icon-192.png',
  './icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      const scope = self.registration.scope;
      const urls = new Set(PRECACHE.map((item) => new URL(item, scope).toString()));
      // 從首頁 HTML 找出 Next.js 產生的 hashed JS/CSS，一併 precache 讓離線重載也能用
      try {
        const homeUrl = new URL('./', scope).toString();
        const htmlRes = await fetch(homeUrl, { cache: 'reload' });
        if (htmlRes && htmlRes.ok) {
          const html = await htmlRes.clone().text();
          await cache.put(homeUrl, htmlRes);
          const matches = html.match(/\/_next\/static\/[^"'\\\s<>]+\.(?:js|css)/g) || [];
          for (const m of matches) {
            urls.add(new URL(m, self.location.origin).toString());
          }
        }
      } catch {
        /* 首頁解析失敗不阻擋安裝 */
      }
      await Promise.all(
        Array.from(urls).map(async (url) => {
          try {
            if (await cache.match(url)) return;
            const res = await fetch(url, { cache: 'reload' });
            if (res && res.ok) await cache.put(url, res.clone());
          } catch {
            /* 單一資產失敗不阻擋安裝 */
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 只處理同來源；OpenRouter 等跨來源 API 不攔截、不快取
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req);
          const cache = await caches.open(VERSION);
          cache.put(new URL('./', self.registration.scope).toString(), fresh.clone()).catch(() => {});
          return fresh;
        } catch {
          const cache = await caches.open(VERSION);
          const cached =
            (await cache.match(new URL('./', self.registration.scope).toString())) ||
            (await cache.match(req));
          return cached || new Response('離線中，請恢復網路後再試。', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
        }
      })()
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone()).catch(() => {});
        return res;
      } catch {
        return new Response('', { status: 504 });
      }
    })()
  );
});
