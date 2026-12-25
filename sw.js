// Cache-first service worker (spec §9): app shell + audio, versioned cache.
const CACHE = 'counting-game-v4';
const CORE = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'js/main.js',
  'js/placement.js',
  'js/rounds.js',
  'js/audio.js',
  'js/storage.js',
  'js/i18n.js',
];
const AUDIO = ['en', 'bg', 'ro', 'sr', 'hr', 'mk', 'sq', 'tr', 'el', 'he', 'uk'].flatMap((locale) => [
  ...['0','1','2','3','4','5','6','7','8','9','star','hash','wrong'].map((k) => `audio/${locale}/${k}.mp3`),
  ...['great', 'yes', 'well-done'].map((p) => `audio/${locale}/praise/${p}.mp3`),
]);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // App shell must be complete (atomic); audio is best-effort so one
      // slow/missing MP3 cannot fail the whole install and leave the app
      // uncached — uncached fetches would then fall back to device TTS.
      .then((cache) =>
        cache.addAll(CORE).then(() =>
          Promise.allSettled(AUDIO.map((url) => cache.add(url))),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(
      (cached) =>
        cached ||
        fetch(event.request).then((response) => {
          if (response.ok && new URL(event.request.url).origin === self.location.origin) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          }
          return response;
        }),
    ),
  );
});
