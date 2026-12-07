const VERSION = '__VERSION__';
const CORE_CACHE = 'acad-core-' + VERSION;
const ASSETS_CACHE = 'acad-assets-v1';
const CORE_URLS = __CORE__;
const IMG_URLS = __IMGS__;
const DOC_URLS = __DOCS__;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CORE_CACHE);
    const batchSize = 8;
    for (let i = 0; i < CORE_URLS.length; i += batchSize) {
      const batch = CORE_URLS.slice(i, i + batchSize);
      await Promise.all(batch.map(async (u) => {
        try {
          const req = new Request(u, { cache: 'reload' });
          const res = await fetch(req);
          if (res.ok) await cache.put(u, res);
        } catch (e) {}
      }));
    }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => k.startsWith('acad-core-') && k !== CORE_CACHE)
        .map((k) => caches.delete(k))
    );
    const assetsCache = await caches.open(ASSETS_CACHE);
    const assetReqs = await assetsCache.keys();
    await Promise.all(
      assetReqs
        .filter((r) => /\/(sbp|security)(\/|$)/.test(new URL(r.url).pathname))
        .map((r) => assetsCache.delete(r))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'CACHE_GROUP') {
    const includeDocs = !!data.includeDocs;
    const list = includeDocs ? IMG_URLS.concat(DOC_URLS) : IMG_URLS;
    event.waitUntil((async () => {
      const cache = await caches.open(ASSETS_CACHE);
      const coreCache = await caches.open(CORE_CACHE);
      let done = 0;
      const total = list.length;
      const notify = async (finished, error) => {
        const clients = await self.clients.matchAll({ includeUncontrolled: true });
        clients.forEach((c) => c.postMessage({ type: 'CACHE_PROGRESS', done, total, finished, error }));
      };
      await notify(false, false);
      const batchSize = 6;
      for (let i = 0; i < list.length; i += batchSize) {
        const batch = list.slice(i, i + batchSize);
        await Promise.all(batch.map(async (u) => {
          try {
            const hit = (await cache.match(u)) || (await coreCache.match(u));
            if (!hit) {
              const res = await fetch(u);
              if (res.ok) await cache.put(u, res);
            }
          } catch (e) {}
          done++;
        }));
        await notify(false, false);
      }
      await notify(true, false);
    })());
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (/\/(sbp|security)(\/|$)/.test(url.pathname)) {
    event.respondWith((async () => {
      const coreCache = await caches.open(CORE_CACHE);
      try {
        const res = await fetch(req, { cache: 'no-cache' });
        if (res && res.ok) coreCache.put(req, res.clone()).catch(() => {});
        return res;
      } catch (e) {
        const cached = await coreCache.match(req);
        if (cached) return cached;
        throw e;
      }
    })());
    return;
  }

  const isKbSearch = url.pathname.endsWith('/kbsearch.json');
  event.respondWith((async () => {
    const coreCache = await caches.open(CORE_CACHE);
    const assetsCache = await caches.open(ASSETS_CACHE);

    if (isKbSearch) {
      const hit = await coreCache.match(req, { ignoreSearch: true });
      if (hit) return hit;
    }

    const hitCore = await coreCache.match(req);
    if (hitCore) return hitCore;

    const hitAssets = await assetsCache.match(req);
    if (hitAssets) return hitAssets;

    try {
      const res = await fetch(req);
      if (res && res.ok) {
        assetsCache.put(req, res.clone()).catch(() => {});
      }
      return res;
    } catch (e) {
      if (req.mode === 'navigate') {
        const fallback = await coreCache.match('./index.html') || await coreCache.match('./');
        if (fallback) return fallback;
      }
      throw e;
    }
  })());
});
