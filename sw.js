/* Pace's service worker. The build (web/vite.config.ts) fills in the version and file list. */

const VERSION = "f85b20cf63a6";
/** Every file of this build: cached on install, so the app opens and runs with no connection. */
const PRECACHE = [
  "./",
  "assets/AsyncContent-BXYCHRW-.js",
  "assets/SegmentedControl-BQ88DjP3.js",
  "assets/account-nBSlwqHI.js",
  "assets/auth-BBISi_bm.js",
  "assets/bills-BQ_iNtf0.js",
  "assets/budgets-T8MwPxeJ.js",
  "assets/charts-DgnxOOTX.js",
  "assets/comparison-BaIIuskT.js",
  "assets/fields-CeqCZ6jR.js",
  "assets/home-qRRdrV_6.js",
  "assets/icons-CMBoR6S-.woff2",
  "assets/index-CHdYcHgM.css",
  "assets/index-QGnSTtAh.js",
  "assets/money-BsBwQivo.js",
  "assets/shared-CZXD8Cwl.js",
  "assets/spending-eE6SMNqe.js",
  "assets/sql-wasm-browser-Bc2XWuq2.js",
  "assets/sql-wasm-browser-Bu87Kycj.wasm",
  "assets/tools-s5iV177i.js",
  "assets/transactions-6cnFKKbi.js",
  "assets/trend-DhTq3aol.js",
  "assets/useActions-B25EqpGi.js",
  "assets/useStateFor-NaUfkyAb.js",
  "favicon.png",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-192.webp",
  "icons/icon-512.png",
  "icons/icon-512.webp",
  "icons/icon.svg",
  "icons/maskable-512.png",
  "icons/maskable-512.webp",
  "manifest.json"
];
const CACHE = `pace-${VERSION}`;
/** The app's page (the site's root is index.html; it's first in PRECACHE). */
const APP_SHELL = './';

self.addEventListener('install', (event) => {
  // The new version waits until the page says to take over (the "Update available" notice), so a
  // page never ends up running half of one version and half of another.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith('pace-') && n !== CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return; // Plaid requests (POST) and the like go to the network.
  const url = new URL(request.url);
  if (!url.href.startsWith(self.registration.scope)) return; // not Pace's (or another site's on the same host)

  // Pages: the network when it answers (so updates show), the cached app otherwise. Every route
  // is the same single-page app, so any URL works offline. A static host such as GitHub Pages
  // answers a page's URL (/bills) with its 404.html, which is the app but with status 404: the
  // cached app is served instead, as a normal page.
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const shell = () => caches.match(APP_SHELL, { cacheName: CACHE });
        try {
          const response = await fetch(request);
          return response.status === 404 ? (await shell()) || response : response;
        } catch {
          return (await shell()) || Response.error();
        }
      })(),
    );
    return;
  }

  // Files: from the cache (the build's file names change with their content), else the network.
  event.respondWith(
    (async () => {
      const cached = await caches.match(request, { cacheName: CACHE });
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && response.type === 'basic') {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then((cache) => cache.put(request, copy)));
      }
      return response;
    })(),
  );
});

// A bill reminder was clicked: bring Pace forward on its Notifications page.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      // Only Pace's own windows: on a shared host (GitHub Pages) other sites have the same origin.
      const scope = self.registration.scope;
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((w) => w.url.startsWith(scope));
      if (open) {
        await open.focus();
        open.postMessage({ type: 'OPEN', path: '/notifications' }); // a route: the router adds the base
      } else await self.clients.openWindow(new URL('notifications', scope).href);
    })(),
  );
});
