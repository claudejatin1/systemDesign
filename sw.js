// Service worker: precache the whole app so it works offline, then keep it fresh.
// Bump VERSION whenever any file changes so clients pick up the new cache.
const VERSION = "sd-studio-v17";
const ASSETS = [
  "./", "./index.html",
  "./chapter-1.html", "./chapter-2.html", "./chapter-3.html", "./chapter-4.html", "./chapter-5.html", "./chapter-6.html", "./chapter-7.html", "./chapter-8.html", "./chapter-9.html", "./chapter-10.html", "./chapter-11.html", "./chapter-12.html", "./chapter-13.html", "./chapter-14.html", "./chapter-15.html", "./chapter-16.html",
  "./notes-fundamentals.html", "./notes-lld.html", "./notes-interview-prep.html",
  "./assets/notes-fundamentals.js", "./assets/notes-lld.js", "./assets/notes-interview-prep.js",
  "./ddia-1.html", "./ddia-2.html", "./ddia-3.html", "./ddia-4.html", "./ddia-5.html", "./ddia-6.html", "./ddia-7.html", "./ddia-8.html", "./ddia-9.html", "./ddia-10.html", "./ddia-11.html", "./ddia-12.html",
  "./assets/ddia-1.js", "./assets/ddia-2.js", "./assets/ddia-3.js", "./assets/ddia-4.js", "./assets/ddia-5.js", "./assets/ddia-6.js", "./assets/ddia-7.js", "./assets/ddia-8.js", "./assets/ddia-9.js", "./assets/ddia-10.js", "./assets/ddia-11.js", "./assets/ddia-12.js", "./assets/ddia-kit.js",
  "./assets/styles.css", "./assets/app.js", "./assets/ring.js",
  "./assets/chapter-1.js", "./assets/chapter-2.js", "./assets/chapter-3.js", "./assets/chapter-4.js", "./assets/chapter-5.js", "./assets/chapter-6.js", "./assets/chapter-7.js", "./assets/chapter-8.js", "./assets/chapter-9.js", "./assets/chapter-10.js", "./assets/chapter-11.js", "./assets/chapter-12.js", "./assets/chapter-13.js", "./assets/chapter-14.js", "./assets/chapter-15.js", "./assets/chapter-16.js",
  "./assets/favicon.svg", "./assets/icons/icon-192.png", "./assets/icons/icon-512.png", "./assets/icons/maskable-512.png", "./assets/icons/apple-touch-180.png",
  "./reader.html", "./code.html", "./assets/code-page.js", "./assets/code/sdi.js", "./assets/code/ddia.js", "./assets/code/notes.js", "./assets/reader.js", "./assets/vendor/pdfjs/pdf.min.mjs", "./assets/vendor/pdfjs/pdf.worker.min.mjs",
  "./manifest.webmanifest"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())
  );
});

// Pages: network first (fresh content), fall back to cache offline.
// Assets: cache first (fast), refresh the cache in the background.
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  const isPage = req.mode === "navigate";
  if (isPage) {
    event.respondWith(
      fetch(req).then(res => { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); return res; })
        .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match("./index.html")))
    );
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(cached => {
      const network = fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; }).catch(() => cached);
      return cached || network;
    })
  );
});
