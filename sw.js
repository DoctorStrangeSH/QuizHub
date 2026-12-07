const CACHE_NAME = 'quizhub-v11';
const SCOPE = new URL(self.registration.scope);
const scoped = (path) => new URL(path, SCOPE).href;
const OFFLINE_PAGE = scoped('offline.html');
const CORE_ASSETS = [
    'manifest.json', 'app/styles/themes.css', 'app/styles/main.css',
    'app/styles/midnight-arcade.css', 'app/styles/spark-arcade-public.css', 'app/assets/pwa/favicon.png',
    'app/assets/pwa/icon-192.png', 'app/assets/pwa/icon-512.png',
    'app/assets/pwa/icon-maskable-512.png', 'app/locales/ru.json', 'app/locales/en.json'
].map(scoped);

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(async (cache) => {
            // Keep the previous worker if this revision cannot show the offline page.
            await cache.add(new Request(OFFLINE_PAGE, { cache: 'reload' }));
            await Promise.allSettled(CORE_ASSETS.map((url) => cache.add(new Request(url, { cache: 'reload' }))));
            await self.skipWaiting();
        })
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(
                keys.filter((key) => key.startsWith('quizhub-') && key !== CACHE_NAME)
                    .map((key) => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);

    if (request.method !== 'GET' || url.origin !== SCOPE.origin ||
        !url.pathname.startsWith(SCOPE.pathname)) return;

    if (request.mode === 'navigate') {
        // The normal shell uses live SDKs; an old copy can stay on its splash.
        event.respondWith(fetch(request, { cache: 'no-store' }).catch(async () => {
            const cache = await caches.open(CACHE_NAME);
            return (await cache.match(OFFLINE_PAGE)) || Response.error();
        }));
        return;
    }

    // Only static app files. Never cache Firebase or private API responses.
    const path = url.pathname.slice(SCOPE.pathname.length);
    const isStatic = path === 'manifest.json' ||
        /^app\/(?:assets|data|styles|locales|modules|store)\/.+\.(?:js|css|json|png|svg|webp|jpg|jpeg|woff2|ogg|mp3)$/.test(path) ||
        /^app\/(?:app|router)\.js$/.test(path);
    if (!isStatic || url.search || request.headers.has('Authorization')) return;

    // Returning online must refresh code. Only fall back to this revision's cache.
    event.respondWith(fetch(request)
        .then((response) => {
            if (response.ok && response.type === 'basic' &&
                !/no-store|private/i.test(response.headers.get('Cache-Control') || '')) {
                const copy = response.clone();
                event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.put(request, copy)));
            }
            return response;
        })
        .catch(async () => {
            const cache = await caches.open(CACHE_NAME);
            return (await cache.match(request)) || Response.error();
        }));
});
