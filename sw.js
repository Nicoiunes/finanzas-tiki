const CACHE_NAME = 'finanzas-tiki-v4';

const PRECACHE_PATHS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './vendor/chart.min.js',
  './js/app.js',
  './js/state.js',
  './js/storage.js',
  './js/format.js',
  './js/theme.js',
  './js/categories.js',
  './js/charts.js',
  './js/supabase-client.js',
  './js/auth.js',
  './js/migration.js',
  './js/insights.js',
  './js/pdf-export.js',
  './js/ui/auth-screen.js',
  './js/ui/summary.js',
  './js/ui/portfolio.js',
  './js/ui/income.js',
  './js/ui/register.js',
  './js/ui/history.js',
  './js/ui/settings.js',
  './js/ui/toast.js',
  './js/ui/confirm-card.js',
  './js/ui/goal-form.js',
  './fonts/inter-var.woff2',
  './fonts/ibm-plex-mono-400.woff2',
  './fonts/ibm-plex-mono-500.woff2',
  './fonts/ibm-plex-mono-600.woff2',
  './icons/icon-192.png',
  './icons/icon-180.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/favicon-32.png',
  './icons/favicon-16.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_PATHS.map((p) => new URL(p, self.location.href).href)))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (event.request.method !== 'GET' || url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => cached);
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});
