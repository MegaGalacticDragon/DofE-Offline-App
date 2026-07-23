const CACHE_NAME = "dofe-offline-cache-v5";

const APP_FILES = [
    "/",
    "/index.html",
    "/dashboard.html",
    "/attendance.html",
    "/incidents.html",
    "/readiness.html",
    "/conflicts.html",
    "/style.css",
    "/app.js",
    "/offline-db.js",
    "/sync.js",
    "/attendance.js",
    "/incidents.js",
    "/readiness.js",
    "/conflicts.js",
    "/manifest.json"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            return cache.addAll(APP_FILES);
        })
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cache => {
                    if (cache !== CACHE_NAME) {
                        return caches.delete(cache);
                    }
                })
            );
        })
    );
});

self.addEventListener("fetch", event => {
    if (event.request.url.includes("/api/")) {
        return;
    }

    event.respondWith(
        caches.match(event.request).then(cachedResponse => {
            return cachedResponse || fetch(event.request);
        })
    );
});