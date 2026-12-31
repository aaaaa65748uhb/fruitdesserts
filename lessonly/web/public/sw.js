// Keeps the app shell available offline and shows push reminders. Answers from
// /api are never stored here: they hold private data.
const CACHE = 'lessonly-v1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add('/')).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((r) => {
      if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put('/', copy))); }
      return r;
    }).catch(() => caches.match('/')));
    return;
  }
  if (!url.pathname.startsWith('/assets/')) return;
  // File names there change with their content, so a stored copy is always right.
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy))); }
    return r;
  })));
});

self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(m.title || 'Lessonly', {
    body: m.body || '', tag: m.tag, icon: '/icon-192.png', badge: '/icon-192.png', dir: 'rtl', lang: 'he', data: { url: m.url || '/' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data.url, location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const open = list[0];
    return open ? open.focus().then((w) => w.navigate(url)).catch(() => self.clients.openWindow(url)) : self.clients.openWindow(url);
  }));
});
