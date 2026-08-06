/* Kreativ ESS — Service Worker
 *
 * Served from /assets/kreativ_ess/sw.js, but MUST be registered with an
 * explicit scope of "/ess/" or it can only control /assets/*. See the
 * registration snippet at the bottom of this file.
 *
 * Why the previous version never worked:
 *   1. STATIC_ASSETS listed /ess/css/..., /ess/js/..., /ess/manifest.json —
 *      none of those paths exist. Assets live under /assets/kreativ_ess/.
 *      cache.addAll() rejects ATOMICALLY if any single URL 404s, so install
 *      failed and the SW never activated. Silently.
 *   2. Nothing anywhere called navigator.serviceWorker.register().
 *   3. Offline API responses returned HTTP 200 with {error:"Offline"}, which
 *      the client read as valid data and rendered as an empty screen.
 *
 * This version precaches nothing by exact asset name, because Frappe emits
 * content-hashed filenames that change every build. It caches the shell
 * on first successful load and runtime-caches hashed assets instead.
 */

const VERSION = "v2";
const SHELL_CACHE = `kreativ-ess-shell-${VERSION}`;
const ASSET_CACHE = `kreativ-ess-assets-${VERSION}`;
const SHELL_URL = "/ess";

// Only the shell is precached. It is the one URL guaranteed to exist and
// guaranteed not to be content-hashed.
self.addEventListener("install", (event) => {
    event.waitUntil(
        caches
            .open(SHELL_CACHE)
            .then((cache) => cache.add(SHELL_URL))
            // Never let a precache miss block activation — a SW that fails to
            // install is worse than one with a cold cache.
            .catch((err) => console.warn("[ESS SW] shell precache failed:", err))
    );
    self.skipWaiting();
});

self.addEventListener("activate", (event) => {
    const keep = new Set([SHELL_CACHE, ASSET_CACHE]);
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)))
            )
            .then(() => self.clients.claim())
    );
});

self.addEventListener("fetch", (event) => {
    const req = event.request;

    // Only handle same-origin GETs. POSTs to the API must never be cached or
    // replayed — a replayed check-in is a duplicate punch, which breaks
    // IN/OUT pairing and stalls the monthly close.
    if (req.method !== "GET") return;

    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    // --- API: network-only, honest failure ------------------------------
    // A 503 (not 200) so the client's res.ok check catches it and can show
    // "You're offline" instead of rendering a blank panel.
    if (url.pathname.startsWith("/api/")) {
        event.respondWith(
            fetch(req).catch(
                () =>
                    new Response(JSON.stringify({ exc_type: "OfflineError", offline: true }), {
                        status: 503,
                        statusText: "Offline",
                        headers: { "Content-Type": "application/json" },
                    })
            )
        );
        return;
    }

    // --- Navigations: network-first, cached shell as fallback -----------
    // Cache-first here would serve a stale shell after every deploy.
    if (req.mode === "navigate") {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    const clone = res.clone();
                    caches.open(SHELL_CACHE).then((c) => c.put(SHELL_URL, clone));
                    return res;
                })
                .catch(() =>
                    caches.match(SHELL_URL).then(
                        (cached) =>
                            cached ||
                            new Response("<h1>Offline</h1>", {
                                status: 503,
                                headers: { "Content-Type": "text/html" },
                            })
                    )
                )
        );
        return;
    }

    // --- Hashed assets: cache-first is safe, the filename changes on build
    if (url.pathname.startsWith("/assets/")) {
        event.respondWith(
            caches.match(req).then(
                (cached) =>
                    cached ||
                    fetch(req).then((res) => {
                        if (res.ok) {
                            const clone = res.clone();
                            caches.open(ASSET_CACHE).then((c) => c.put(req, clone));
                        }
                        return res;
                    })
            )
        );
    }
});

/* ---------------------------------------------------------------------------
 * REGISTRATION — add this to the bundle's init(). Nothing registers the SW
 * today, which is why sw.js has been dead code since it was written.
 *
 *   if ("serviceWorker" in navigator && location.protocol === "https:") {
 *       window.addEventListener("load", () => {
 *           navigator.serviceWorker
 *               .register("/assets/kreativ_ess/sw.js", { scope: "/ess/" })
 *               .catch((e) => console.warn("[ESS] SW registration failed:", e));
 *       });
 *   }
 *
 * Two constraints:
 *   - HTTPS only (or localhost). Over plain http:// on the LAN, neither the
 *     service worker nor navigator.geolocation will ever run.
 *   - The explicit scope is required. A SW served from /assets/ defaults to
 *     scope /assets/ and would never control /ess. Nginx must also send
 *     `Service-Worker-Allowed: /ess/` for that wider scope to be accepted:
 *
 *       location = /assets/kreativ_ess/sw.js {
 *           add_header Service-Worker-Allowed "/ess/";
 *       }
 *
 * NOT IMPLEMENTED: offline check-in queueing. Right now an offline punch is
 * lost. On a factory floor with patchy wifi that is the single highest-value
 * PWA feature. It needs an IndexedDB queue plus Background Sync, and a
 * server-side idempotency key on (employee, client_punch_id) so a replayed
 * queue entry cannot create a duplicate Employee Checkin. Worth doing, but
 * it must be designed against the pairing logic, not bolted on.
 * ------------------------------------------------------------------------ */
