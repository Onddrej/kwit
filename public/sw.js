// Kwit: jednoduchý service worker. Stránky a súbory aplikácie sa ukladajú do vyrovnávacej pamäte,
// aby sa appka otvorila aj bez internetu. Dáta zo servera (Supabase) sa nikdy neukladajú sem;
// offline ich zastupuje lokálna kópia v aplikácii.
const CACHE = "kwit-shell-v1";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/_next/data")) return;

  const isStatic = url.pathname.startsWith("/_next/static") || /\.(png|svg|ico|webp|woff2?)$/.test(url.pathname);
  if (isStatic) {
    // súbory s hashom v názve sú nemenné: najprv pamäť, potom sieť
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
    return;
  }

  // stránky: najprv sieť, bez internetu posledná uložená verzia
  event.respondWith(
    fetch(req)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match("/"))),
  );
});
