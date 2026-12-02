// Service worker HD Junior: aplikasi bisa dipasang di HP & tetap bisa dibuka saat sinyal hilang.
// - Berkas aplikasi (HTML/JS/CSS/logo) disimpan di cache per versi.
// - /api/data: ambil dari jaringan dulu; bila offline, pakai salinan terakhir (hanya baca).
// - API lain tidak pernah disimpan. Data cache dihapus saat logout.
const VERSION = "611789c4dd708a78f970";
const SHELL = "hdjunior-shell-" + VERSION;
const DATA = "hdjunior-data";
const ASSETS = ["/", "/app.611789c4dd.js", "/app.708a78f970.css", "/logo.png", "/fonts/PlusJakartaSans.woff", "/manifest.webmanifest", "/icon-192.png"];

self.addEventListener("install", e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("hdjunior-shell-") && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", e => { if (e.data === "logout") caches.delete(DATA); });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname === "/api/data") {
    e.respondWith(fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(DATA).then(c => c.put("/api/data", copy)); }
      return res;
    }).catch(() => caches.open(DATA).then(c => c.match("/api/data")).then(r => r || new Response(JSON.stringify({ ok: false, code: "NETWORK", message: "Offline" }), { status: 503, headers: { "Content-Type": "application/json" } }))));
    return;
  }
  if (url.pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match("/")));
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
