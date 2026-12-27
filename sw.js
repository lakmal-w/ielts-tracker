// Network first, so updates arrive when online; the cache keeps it working offline.
const CACHE = 'ielts-tracker-v1';
const FILES = ['./', 'index.html', 'styles.css', 'plan.js', 'calendar.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', 'reminders.ics'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
