// Kwit: service worker. Vďaka nemu sa appka otvorí a dá sa používať aj bez internetu.
// Dáta zo servera (Supabase) sa sem nikdy neukladajú; offline ich zastupuje lokálna kópia v aplikácii.
//
// Ako to funguje:
// 1. Kostry obrazoviek. Každá obrazovka appky je na serveri rovnaká pre všetky skupiny a transakcie
//    (id si appka číta z adresy a dáta z úložiska zariadenia). Preto si vopred uložíme jednu kópiu každej
//    obrazovky aj so všetkými súbormi, ktoré potrebuje. Offline tak funguje aj obrazovka, ktorú používateľ
//    ešte nikdy neotvoril, napríklad nový výdavok v čerstvo pripojenej skupine.
// 2. Súbory appky (/_next/static) majú hash v názve a nemenia sa: najprv pamäť, potom sieť.
// 3. Ukladajú sa len úspešné odpovede. Chybná odpoveď servera sa nikdy nezapamätá.
//
// Ak pribudne nová obrazovka, treba ju pridať do ROUTES. Ak by niektorá stránka začala na serveri
// vykresľovať obsah podľa id v adrese, do ROUTES nepatrí (offline by ukázala cudzí obsah).
const CACHE = "kwit-shell-v2";
const META = "/__kwit/meta";
const REFRESH_AFTER = 6 * 60 * 60 * 1000; // kostry sa obnovia najneskôr po 6 hodinách alebo po novom nasadení
const MAX_PAYLOADS = 300; // strop pre uložené odpovede navigácie

// Poradie je dôležité: presnejšie vzory sú pred všeobecnejšími.
const ROUTES = [
  { key: "home", re: /^\/$/, sample: "/" },
  { key: "activity", re: /^\/activity$/, sample: "/activity" },
  { key: "trips", re: /^\/trips$/, sample: "/trips" },
  { key: "profile", re: /^\/profile$/, sample: "/profile" },
  { key: "group-new", re: /^\/groups\/new$/, sample: "/groups/new" },
  { key: "group", re: /^\/groups\/[^/]+$/, sample: "/groups/_" },
  { key: "group-settings", re: /^\/groups\/[^/]+\/settings$/, sample: "/groups/_/settings" },
  { key: "tx-new", re: /^\/groups\/[^/]+\/tx\/new$/, sample: "/groups/_/tx/new" },
  { key: "tx", re: /^\/groups\/[^/]+\/tx\/[^/]+$/, sample: "/groups/_/tx/_" },
  { key: "trip", re: /^\/trips\/[^/]+$/, sample: "/trips/_" },
];
const routeFor = (pathname) => ROUTES.find((r) => r.re.test(pathname));
const docKey = (r) => `/__kwit/doc/${r.key}`;
const fullKey = (r) => `/__kwit/full/${r.key}`;

// Stránka s id v adrese si po načítaní kostry vyžiada zvyšok obsahu týmto dopytom (Next.js „client resume“).
const RESUME_HEADERS = { rsc: "1", "next-router-prefetch": "1", "next-router-segment-prefetch": "/_full" };
const RESUME_RE = /__NEXT_CLIENT_RESUME=fetch\(location\.pathname\+'(\?[^']*)'/;
const ASSET_RE = /\/_next\/static\/[^"'\\\s)<>]+/g;
const isAsset = (pathname) => pathname.startsWith("/_next/static/");
const isStaticFile = (pathname) => isAsset(pathname) || /\.(png|svg|ico|webp|woff2?)$/.test(pathname);

function collectAssets(text, into) {
  for (const m of text.match(ASSET_RE) || []) into.add(m);
}

async function readMeta(cache) {
  try {
    const hit = await cache.match(META);
    return hit ? await hit.json() : null;
  } catch {
    return null;
  }
}

let precaching = null;
let lastAttempt = 0;

/** Stiahne kostry všetkých obrazoviek a ich súbory. Pri akejkoľvek chybe ostane v pamäti predošlá úplná sada. */
function precache() {
  if (precaching) return precaching;
  lastAttempt = Date.now();
  precaching = doPrecache().finally(() => {
    precaching = null;
  });
  return precaching;
}

async function doPrecache() {
  const cache = await caches.open(CACHE);
  const assets = new Set();
  const shells = [];
  for (const r of ROUTES) {
    const res = await fetch(r.sample, { credentials: "same-origin", cache: "no-store" });
    if (!res.ok || !(res.headers.get("content-type") || "").includes("text/html")) throw new Error(`kostra ${r.sample}: ${res.status}`);
    const html = await res.text();
    collectAssets(html, assets);
    collectAssets(res.headers.get("link") || "", assets);
    shells.push([docKey(r), html, { "content-type": "text/html; charset=utf-8" }]);
    const resume = RESUME_RE.exec(html);
    if (resume) {
      const full = await fetch(r.sample + resume[1], { credentials: "same-origin", cache: "no-store", headers: RESUME_HEADERS });
      if (!full.ok) throw new Error(`obsah ${r.sample}: ${full.status}`);
      const body = await full.text();
      collectAssets(body, assets);
      const headers = { "content-type": full.headers.get("content-type") || "text/x-component" };
      full.headers.forEach((v, k) => {
        if (k.startsWith("x-nextjs-")) headers[k] = v;
      });
      shells.push([fullKey(r), body, headers]);
    }
  }

  // Najprv súbory, až potom kostry: uložená kostra nikdy neodkazuje na súbor, ktorý v pamäti chýba.
  const queue = [...assets];
  for (let i = 0; i < queue.length; i++) {
    const url = queue[i];
    let res = await cache.match(url);
    if (!res) {
      res = await fetch(url, { credentials: "same-origin" });
      if (!res.ok) throw new Error(`súbor ${url}: ${res.status}`);
      await cache.put(url, res.clone());
    }
    if (url.endsWith(".css")) {
      // písma sú uvedené až v štýloch
      const css = await res.text();
      for (const m of css.matchAll(/url\(([^)]+)\)/g)) {
        const ref = m[1].replace(/["']/g, "");
        if (ref.startsWith("data:")) continue;
        const abs = new URL(ref, new URL(url, self.location.origin)).pathname;
        if (isAsset(abs) && !assets.has(abs)) {
          assets.add(abs);
          queue.push(abs);
        }
      }
    }
  }
  for (const [key, body, headers] of shells) await cache.put(key, new Response(body, { headers }));

  const before = await readMeta(cache);
  const sameBuild = before && before.assets.length === assets.size && before.assets.every((a) => assets.has(a));
  const keys = await cache.keys();
  const payloads = keys.filter((k) => !new URL(k.url).pathname.startsWith("/__kwit/") && !isStaticFile(new URL(k.url).pathname));
  for (const k of keys) {
    const p = new URL(k.url).pathname;
    if (p.startsWith("/__kwit/")) continue;
    // po novom nasadení zmažeme súbory a odpovede starej verzie; inak len strážime strop uložených odpovedí
    if (!sameBuild ? !assets.has(p) : !isStaticFile(p) && payloads.length > MAX_PAYLOADS) await cache.delete(k);
  }
  await cache.put(META, new Response(JSON.stringify({ at: Date.now(), assets: [...assets] }), { headers: { "content-type": "application/json" } }));
}

/** Po úspešnom načítaní stránky zo siete skontroluje, či netreba kostry obnoviť (nové nasadenie alebo uplynul čas). */
async function refreshIfStale(html) {
  if (precaching || Date.now() - lastAttempt < 60 * 1000) return;
  const cache = await caches.open(CACHE);
  const meta = await readMeta(cache);
  const used = new Set();
  collectAssets(html, used);
  const known = new Set(meta ? meta.assets : []);
  const stale = !meta || Date.now() - meta.at > REFRESH_AFTER || [...used].some((a) => !known.has(a));
  if (stale) await precache().catch(() => {});
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  // bez internetu pri inštalácii sa kostry stiahnu pri najbližšom načítaní stránky
  event.waitUntil(precache().catch(() => {}));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

// Jazyk appky si pamätá zariadenie (kwit:lang, src/lib/i18n); bez neho ostáva slovenčina.
const OFFLINE_PAGE = `<!doctype html><html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Kwit: bez pripojenia</title>
<style>body{font-family:system-ui,sans-serif;background:#f4f6f1;color:#10231c;margin:0;min-height:100vh;display:grid;place-items:center;text-align:center;padding:24px}a,button{display:inline-block;margin:6px;padding:12px 18px;border-radius:14px;border:0;background:#157a57;color:#fff;font:inherit;font-weight:700;text-decoration:none}button{background:#e9efe6;color:#10231c}</style></head>
<body><div><h1 id="t" style="font-size:22px">Si bez pripojenia</h1><p id="p">Táto stránka sa dá otvoriť len s internetom. Tvoje skupiny a výdavky sú dostupné aj offline.</p><a id="o" href="/">Otvoriť Kwit</a><button id="r" onclick="location.reload()">Skúsiť znova</button></div>
<script>try{if(localStorage.getItem("kwit:lang")==="en"){document.documentElement.lang="en";document.title="Kwit: offline";t.textContent="You are offline";p.textContent="This page only opens with internet. Your groups and expenses are available offline too.";o.textContent="Open Kwit";r.textContent="Try again"}}catch(e){}</script></body></html>`;
const offlinePage = () => new Response(OFFLINE_PAGE, { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });

/** Otvorenie stránky: najprv sieť, bez nej (alebo pri chybe servera) uložená kostra obrazovky. */
async function openPage(event, url) {
  const route = routeFor(url.pathname);
  try {
    const res = await fetch(event.request);
    if (res.ok && route) {
      const copy = res.clone();
      event.waitUntil(copy.text().then(refreshIfStale).catch(() => {}));
    }
    if (res.status < 500 || !route) return res;
  } catch {
    /* bez siete: pokračujeme kostrou */
  }
  const cache = await caches.open(CACHE);
  let shell = route && (await cache.match(docKey(route)));
  if (route && !shell) {
    // kostry sa ešte nestihli uložiť (napr. prvé spustenie hneď bez siete): skúsime to teraz
    await precache().catch(() => {});
    shell = await cache.match(docKey(route));
  }
  return shell || offlinePage();
}

/** Súbor appky: najprv pamäť, potom sieť. Do pamäte ide len úspešná odpoveď. */
async function staticFile(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) await cache.put(req, res.clone());
  return res;
}

/** Odpovede navigácie v appke: najprv sieť; offline rovnaká uložená odpoveď, alebo obsah kostry obrazovky. */
async function payload(req, url) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) await cache.put(req, res.clone());
    if (res.status < 500) return res;
  } catch {
    /* bez siete */
  }
  const route = routeFor(url.pathname);
  if (route && req.headers.get("next-router-segment-prefetch") === "/_full") {
    const full = await cache.match(fullKey(route));
    if (full) return full;
  }
  // Bez uloženej odpovede necháme dopyt zlyhať: appka potom stránku otvorí celú, a tú obslúži kostra.
  return (await cache.match(req)) || Response.error();
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/__kwit/")) return;
  if (req.mode === "navigate") event.respondWith(openPage(event, url));
  else if (isStaticFile(url.pathname)) event.respondWith(staticFile(req));
  else event.respondWith(payload(req, url));
});
