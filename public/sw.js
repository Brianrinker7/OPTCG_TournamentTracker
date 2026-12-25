// Merry service worker: makes the app open with no signal. Data never goes through here: the app keeps its own
// copy in localStorage and syncs through the outbox (src/store.js). Only same-origin GETs are cached.
//   - the page itself: network first (fresh deploys show up), cached copy if the network is slow or gone
//   - hashed build files, icons, manifest: cache first (a new build has new file names)
const CACHE = 'merry-v3'; // bump when icons or other unhashed files change
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png'];
const NETWORK_WAIT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function pageFromNetwork(request) {
  return fetch(request).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put('/', copy));
    }
    return res;
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    const network = pageFromNetwork(request);
    const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_WAIT_MS));
    event.respondWith(
      Promise.race([network.catch(() => null), timeout]).then((res) => res
        || caches.match('/').then((hit) => hit || network)),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => hit || fetch(request).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(request, copy));
      }
      return res;
    })),
  );
});
