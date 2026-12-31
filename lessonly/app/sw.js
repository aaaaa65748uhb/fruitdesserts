// Phone edition: the whole app is kept on the device and opens without a
// connection. The build fills in the list of files. It never sees any data.
const VERSION = '8bbe4cba4356', FILES = ["assets/App-DIxU4dlG.js","assets/Calendar-DbhCvlQ5.js","assets/Homework-CPpRR9FB.js","assets/Payments-D_24Teg2.js","assets/Reports-2jB_-0Z4.js","assets/Settings-2GvvtEID.js","assets/Student-BGvYjl8g.js","assets/Students-CG_CIqnU.js","assets/__vite-browser-external-D2hDQbjp.js","assets/__vite-browser-external-RtIMYRWv.js","assets/book-open-check-BiLUDD40.js","assets/chevron-left-DCi3mDiH.js","assets/chevron-right-RSqrjVlz.js","assets/chunk-7UUTIDJI-E-oWbNs5.js","assets/empty-DM-WOrp7.bin","assets/file-spreadsheet-Bfeti2SA.js","assets/files-BeclPBd3.js","assets/frank-ruhl-libre-extra-wght-normal-a5g2sk2J.woff2","assets/frank-ruhl-libre-hebrew-wght-normal-dlS7OTxi.woff2","assets/frank-ruhl-libre-latin-ext-wght-normal-XqZwqMlr.woff2","assets/frank-ruhl-libre-latin-wght-normal-DcWwiAwz.woff2","assets/ibm-plex-sans-hebrew-cyrillic-ext-400-normal-BTvn3VpU.woff2","assets/ibm-plex-sans-hebrew-cyrillic-ext-500-normal-BMyEGUNZ.woff2","assets/ibm-plex-sans-hebrew-cyrillic-ext-600-normal-Dqasqmw9.woff2","assets/ibm-plex-sans-hebrew-cyrillic-ext-700-normal-CGEIk7r2.woff2","assets/ibm-plex-sans-hebrew-extra-400-normal-C38l4VTc.woff2","assets/ibm-plex-sans-hebrew-extra-500-normal-aAJiz65t.woff2","assets/ibm-plex-sans-hebrew-extra-600-normal-1-p5D1ao.woff2","assets/ibm-plex-sans-hebrew-extra-700-normal-s0fU8JJP.woff2","assets/ibm-plex-sans-hebrew-hebrew-400-normal-kTAPcSoX.woff2","assets/ibm-plex-sans-hebrew-hebrew-500-normal-ByBzrYrD.woff2","assets/ibm-plex-sans-hebrew-hebrew-600-normal-4wE9kfmc.woff2","assets/ibm-plex-sans-hebrew-hebrew-700-normal-DBS2-qqc.woff2","assets/ibm-plex-sans-hebrew-latin-400-normal-CKymJcb8.woff2","assets/ibm-plex-sans-hebrew-latin-500-normal-CWxpFCy2.woff2","assets/ibm-plex-sans-hebrew-latin-600-normal-Dj8glSk4.woff2","assets/ibm-plex-sans-hebrew-latin-700-normal-m2B2qfXF.woff2","assets/ibm-plex-sans-hebrew-latin-ext-400-normal-BCFbGqFI.woff2","assets/ibm-plex-sans-hebrew-latin-ext-500-normal-Z9xvWl64.woff2","assets/ibm-plex-sans-hebrew-latin-ext-600-normal-DS1Dgm-S.woff2","assets/ibm-plex-sans-hebrew-latin-ext-700-normal-BjoqGhsJ.woff2","assets/index-CdBeUYp5.js","assets/index-KNctcL1J.css","assets/library-P2PHxZD-.bin","assets/local-DgPYdGQ9.js","assets/memfs2opfs-BiQBLQUJ.js","assets/nodefs-B5XRymxR.js","assets/opfs-ahp-DMdrn1Zb.js","assets/preload-helper-DVGy2Y_0.js","assets/program-D54Zr9Fp.bin","assets/rolldown-runtime-Dl_DZoUm.js","assets/sheets-DOV1xG9f.js","assets/trash-NQCHOrJZ.js","assets/types-CLSYC6a0.js","assets/ui-ucTlPx-a.js","assets/users-Bs3TonLs.js","assets/wallet-BIqv_Dgn.js","icon-180.png","icon-192.png","icon-512.png","icon-maskable.png","icon.svg","index.html","manifest.webmanifest","theme.js"];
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
