// Keeps the app files on the phone so it opens offline. Customer data is not here; it is in IndexedDB.
// VERSION changes with the files: `npm test` fails and prints the new value when it is out of date.
const VERSION = '273cadda6677';
const PREFIX = 'subtrack-'; // every app on this github.io address shares cache storage, so touch only our own
const CACHE = PREFIX + VERSION;
const FILES = [
  './', 'manifest.webmanifest', 'css/app.css', 'icons/icon-192.png',
  'js/app.js', 'js/csv.js', 'js/data.js', 'js/dates.js', 'js/forms.js', 'js/i18n.js', 'js/money.js',
  'js/phone.js', 'js/report.js', 'js/settings.js', 'js/store.js', 'js/ui.js'
];

const precache = async () => (await caches.open(CACHE)).addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(precache()); });

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const root = new URL('./', self.registration.scope).href;
  const isApp = e.request.mode === 'navigate' && [root, root + 'index.html'].includes(url.origin + url.pathname);
  e.respondWith((async () => {
    const hit = await (await caches.open(CACHE)).match(isApp ? root : e.request);
    if (hit) return hit;
    if (isApp) e.waitUntil(precache().catch(() => {})); // another app may have cleared our files; put them back
    return fetch(e.request);
  })());
});
