// Phone edition: the whole app is kept on the device and opens without a
// connection. The build fills in the list of files. It never sees any data.
const VERSION = '__VERSION__', FILES = __FILES__;
const PREFIX = 'lessonly-app-', CACHE = PREFIX + VERSION;
const fixed = (f) => f.startsWith('assets/'); // the name changes whenever the content does

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  const older = await Promise.all((await caches.keys()).filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.open(k)));
  await Promise.all(FILES.map(async (f) => {
    // The large engine files are copied from the previous version, not downloaded again.
    if (fixed(f)) for (const o of older) { const hit = await o.match(f); if (hit) return cache.put(f, hit); }
    const res = await fetch(f, fixed(f) ? {} : { cache: 'reload' });
    if (!res.ok) throw new Error(`${f}: ${res.status}`);
    return cache.put(f, res);
  }));
})()));

// Other apps may live on the same address: only our own old copies are removed.
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('message', (e) => { if (e.data === 'use-now') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const url = new URL(e.request.url);
  const name = e.request.mode === 'navigate' ? 'index.html' : url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (!FILES.includes(name)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(name);
    if (hit) return hit;
    const res = await fetch(e.request.mode === 'navigate' ? name : e.request);
    if (res.ok) e.waitUntil(cache.put(name, res.clone()));
    return res;
  })());
});
