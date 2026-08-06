// Kreativ ESS Service Worker — offline support
const CACHE_NAME = "kreativ-ess-v1";
const STATIC_ASSETS = [
    "/ess",
    "/ess/css/kreativ_ess.bundle.css",
    "/ess/js/kreativ_ess.bundle.js",
    "/ess/manifest.json",
    "/ess/images/Kreativ-Icon-150x150.png",
    "/ess/images/Kreativ-Logo21.png",
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
    );
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        )
    );
    self.clients.claim();
});

self.addEventListener("fetch", (event) => {
    // Network-first for API calls, cache-first for static assets
    if (event.request.url.includes("/api/")) {
        event.respondWith(
            fetch(event.request).catch(() => {
                return new Response(JSON.stringify({ error: "Offline" }), {
                    headers: { "Content-Type": "application/json" },
                });
            })
        );
    } else {
        event.respondWith(
            caches.match(event.request).then((cached) => {
                return cached || fetch(event.request).then((response) => {
                    const clone = response.clone();
                    caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
                    return response;
                });
            })
        );
    }
});