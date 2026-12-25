// Offline: App, Draft-Motor und Kartenbilder kommen aus dem Speicher des iPhones.
const VERSION = "20261225-104046";            // bauen.py setzt die Version ein
const APP = "app-" + VERSION;
const BILDER = "karten-bilder-v1";        // gleicher Name wie in app.js – Bilder überleben Updates
const DATEIEN = ["./", "index.html", "app.css", "app.js", "motor.js", "manifest.webmanifest", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "fonts/LIZENZ.txt", "fonts/barlow-400.woff2", "fonts/barlow-500.woff2", "fonts/barlow-700.woff2", "fonts/barlow-800.woff2", "fonts/chakra-petch-600.woff2", "py/cubegen.json", "pyodide/pyodide.js", "pyodide/pyodide.asm.js", "pyodide/pyodide.asm.wasm", "pyodide/python_stdlib.zip", "pyodide/pyodide-lock.json", "chaos/band.js", "chaos/highlights.js", "chaos/logo.js", "chaos/logo.css", "chaos/klang.js", "chaos/treffer.js", "chaos/aufreissen.js", "chaos/sorten.js", "buzzer/", "buzzer/index.html", "chaos/block.jpg", "chaos/chain.jpg", "chaos/chaos.jpg", "chaos/collector.jpg", "chaos/commander.jpg", "chaos/forbidden.jpg", "chaos/ikonen.jpg", "chaos/masters.jpg", "chaos/mystery.jpg", "chaos/neuzeit.jpg", "chaos/nuller.jpg", "chaos/oldschool.jpg", "chaos/pauper.jpg", "chaos/power.jpg", "chaos/themen.jpg", "chaos/ub.jpg", "chaos/urza.jpg", "chaos/vintage.jpg"];

self.addEventListener("install", ev => {
  // cache: "reload" holt jede Datei frisch vom Server – sonst landet eine alte app.js aus dem Browser-Zwischenspeicher
  // (GitHub Pages: 10 Minuten) unter der neuen Version und das Update kommt nie an
  ev.waitUntil(caches.open(APP).then(c => c.addAll(DATEIEN.map(u => new Request(u, {cache: "reload"})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith("app-") && n !== APP).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const r = ev.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  // Kartenbilder: erst aus dem Speicher, sonst aus dem Netz
  if (u.hostname === "cards.scryfall.io" || (u.hostname === "api.scryfall.com" && u.pathname === "/cards/named")) {
    ev.respondWith(caches.open(BILDER).then(c => c.match(r.url)).then(t => t || fetch(r)));
    return;
  }
  if (u.origin !== self.location.origin) return;
  // Mitgelieferte Cubes: lieber frisch, offline aus dem Speicher
  if (u.pathname.includes("/cubes/")) {
    ev.respondWith(fetch(r).then(a => { const k = a.clone(); caches.open(APP).then(c => c.put(r, k)); return a; })
      .catch(() => caches.match(r, {ignoreSearch: true})));
    return;
  }
  ev.respondWith(caches.match(r, {ignoreSearch: true}).then(t => t || fetch(r)));
});
