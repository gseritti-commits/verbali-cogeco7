import sys, json, pathlib
from PIL import Image
html_in, res, out = map(pathlib.Path, sys.argv[1:4])
out.mkdir(parents=True, exist_ok=True)
VER = "1.5.0"
sette = Image.open(res/"sette.png").convert("RGBA")
for n, maskable in [(192, False), (512, False), (512, True), (180, False)]:
    bg = Image.new("RGBA", (n, n), (255, 255, 255, 255))
    s = int(n * (0.62 if maskable else 0.8)); im = sette.resize((s, s), Image.LANCZOS)
    bg.alpha_composite(im, ((n - s) // 2, (n - s) // 2))
    name = "apple-touch-icon.png" if n == 180 else f"icona-{n}{'-maskable' if maskable else ''}.png"
    bg.convert("RGB").save(out/name)
(out/"manifest.webmanifest").write_text(json.dumps({
  "name": "Verbali COGECO7", "short_name": "Verbali", "lang": "it", "start_url": "./", "scope": "./", "id": "./",
  "display": "standalone", "background_color": "#f2f6f7", "theme_color": "#1257a5",
  "description": "Verbali di riunione che funzionano anche senza internet.",
  "icons": [{"src": "icona-192.png", "sizes": "192x192", "type": "image/png"},
            {"src": "icona-512.png", "sizes": "512x512", "type": "image/png"},
            {"src": "icona-512-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, ensure_ascii=False, indent=1))
(out/"sw.js").write_text(f"""// Tiene l'app nel telefono: dopo la prima apertura funziona senza internet.
const CACHE = "verbali-{VER}";
const FILE = ["./", "./index.html", "./manifest.webmanifest", "./icona-192.png", "./icona-512.png", "./icona-512-maskable.png", "./apple-touch-icon.png"];
self.addEventListener("install", (e) => {{ e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILE.map((u) => new Request(u, {{ cache: "reload" }})))).then(() => self.skipWaiting())); }});
self.addEventListener("activate", (e) => {{
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== CACHE).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
}});
// Prima la copia nel telefono (veloce e senza rete); se c'è internet controlla in sottofondo se esiste una versione nuova.
self.addEventListener("fetch", (e) => {{
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const chiave = e.request.mode === "navigate" ? "./index.html" : e.request;
  e.respondWith(caches.open(CACHE).then(async (c) => {{
    const salvata = await c.match(chiave, {{ ignoreSearch: true }});
    const rete = fetch(e.request).then((r) => {{ if (r.ok && e.request.mode !== "navigate") c.put(e.request, r.clone()); return r; }}).catch(() => null);
    return salvata || (await rete) || new Response("Non disponibile senza internet", {{ status: 503 }});
  }}));
}});
""")
h = html_in.read_text()
testa = """<meta name="theme-color" content="#1257a5">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="icon" type="image/png" href="icona-192.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Verbali">
"""
h = h.replace('<meta name="description"', testa + '<meta name="description"', 1)
reg = """<script>
// App installata: si registra perché funzioni anche senza internet.
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  const aggiornabile = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((r) => r.update()).catch(() => {});
  // Arriva una versione nuova: si ricarica subito, se non si sta scrivendo un verbale; altrimenti al ritorno all'elenco.
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!aggiornabile || window.aggiornamentoPronto) return;
    window.aggiornamentoPronto = true;
    if (!/^#(v-|nuovo)/.test(location.hash) && !document.querySelector("dialog[open]")) location.reload();
  });
}
</script>
"""
h = h.replace("</body>", reg + "</body>", 1)
assert h.count("manifest.webmanifest") == 1 and "serviceWorker" in h
(out/"index.html").write_text(h)
print(sorted(p.name for p in out.iterdir()))
