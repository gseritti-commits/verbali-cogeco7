// Tiene l'app nel telefono: dopo la prima apertura funziona senza internet.
const CACHE = "verbali-1.4.1";
const FILE = ["./", "./index.html", "./manifest.webmanifest", "./icona-192.png", "./icona-512.png", "./icona-512-maskable.png", "./apple-touch-icon.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
// Prima la copia nel telefono (veloce e senza rete); se c'è internet controlla in sottofondo se esiste una versione nuova.
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const chiave = e.request.mode === "navigate" ? "./index.html" : e.request;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const salvata = await c.match(chiave, { ignoreSearch: true });
    const rete = fetch(e.request).then((r) => { if (r.ok && e.request.mode !== "navigate") c.put(e.request, r.clone()); return r; }).catch(() => null);
    return salvata || (await rete) || new Response("Non disponibile senza internet", { status: 503 });
  }));
});
