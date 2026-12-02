/* Pace's service worker. The build (web/vite.config.ts) fills in the version and file list. */

const VERSION = "d60820ff3065";
/** Every file of this build: cached on install, so the app opens and runs with no connection. */
const PRECACHE = [
  "./",
  "assets/AsyncContent-BUUnvy62.js",
  "assets/MaterialIcons-7oKWXygK.ttf",
  "assets/SegmentedControl-lLJ_m3x_.js",
  "assets/account-DLqQIeMp.js",
  "assets/auth-qdqDzmU-.js",
  "assets/bills-DDRFMlCG.js",
  "assets/budgets-C4EdxGvT.js",
  "assets/charts-BX_DyP1O.js",
  "assets/comparison-Bbd6rK_6.js",
  "assets/fields-BUNW0RnO.js",
  "assets/home-DoS7KHNd.js",
  "assets/index-DCOc-ZCt.js",
  "assets/index-DjMsW6x6.css",
  "assets/money-CvqGc_3z.js",
  "assets/shared-36MqqkHR.js",
  "assets/spending-DiMERtbo.js",
  "assets/sql-wasm-browser-Bu87Kycj.wasm",
  "assets/tools-DwPuphpJ.js",
  "assets/transactions-BYo7czh2.js",
  "assets/trend-DhTq3aol.js",
  "assets/useActions-DWfDiiVo.js",
  "assets/useStateFor-TuvXbOGq.js",
  "favicon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon.svg",
  "icons/maskable-512.png",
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
