const CACHE_NAME = "music-x-shell-v48";
const SHELL_ASSETS = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png", "./icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(SHELL_ASSETS.map((asset) => cache.add(asset).catch(() => {})))
    ).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (
    (url.protocol !== "https:" && url.protocol !== "http:") ||
    url.origin !== self.location.origin ||
    url.pathname.endsWith("config.json") ||
    url.pathname.endsWith("version.json")
  ) {
    return;
  }

  const isHtmlNav =
    req.mode === "navigate" ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith(".html");

  event.respondWith(
    fetch(isHtmlNav ? req.url : req, isHtmlNav ? { cache: "no-cache" } : undefined)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) => {
          if (hit) return hit;
          if (isHtmlNav) {
            return caches.match("./index.html", { ignoreSearch: true }).then(
              (shell) => shell || new Response("Offline", { status: 503, statusText: "Offline" })
            );
          }
          return new Response("", { status: 503, statusText: "Offline" });
        })
      )
  );
});
