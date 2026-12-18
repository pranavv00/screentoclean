// Bump VERSION to drop every cache an older worker wrote.
const VERSION = "v1";
const PAGES = "stc-pages-" + VERSION;
const ASSETS = "stc-assets-" + VERSION;
// Not versioned: a file shared just before an update must survive activation.
const SHARE = "stc-share";
const SHARED_FILE = "/shared-file";
const PRECACHE = ["/", "/editor", "/sample.svg"];

function cacheFirst(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/ocr/") ||
    /\.(woff2?|ttf|otf)$/.test(url.pathname)
  );
}

async function put(cacheName, request, response) {
  if (!response.ok || response.type !== "basic") return;
  const cache = await caches.open(cacheName);
  await cache.put(request, response);
}

// Store the pages, then every build asset they reference, so the first visit is enough to work offline.
async function precache() {
  const pages = await caches.open(PAGES);
  const assets = new Set();
  for (const path of PRECACHE) {
    const response = await fetch(path, { cache: "reload" });
    if (!response.ok) throw new Error(path + " " + response.status);
    if (response.headers.get("content-type")?.includes("text/html")) {
      const html = await response.clone().text();
      for (const match of html.matchAll(/\/_next\/static\/[^"'\s\\)]+/g)) assets.add(match[0]);
    }
    await pages.put(path, response);
  }
  await cacheAssets([...assets]);
}

// Also follows the lazy chunks a script names, so features first used offline (export, OCR) still load.
async function cacheAssets(paths, seen = new Set()) {
  const cache = await caches.open(ASSETS);
  const found = [];
  await Promise.all(
    paths.map(async (path) => {
      const url = new URL(path, location.origin);
      if (url.origin !== location.origin || !cacheFirst(url) || seen.has(url.href)) return;
      seen.add(url.href);
      try {
        let response = await cache.match(url);
        if (!response) {
          response = await fetch(url);
          await put(ASSETS, url, response.clone());
        }
        if (url.pathname.endsWith(".js"))
          for (const match of (await response.text()).matchAll(/static\/(?:chunks|media)\/[\w.~-]+/g))
            found.push("/_next/" + match[0]);
      } catch {
        /* Fetched again on first use. */
      }
    }),
  );
  if (found.length) await cacheAssets(found, seen);
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = [PAGES, ASSETS, SHARE];
      for (const key of await caches.keys()) if (!keep.includes(key)) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data?.type === "CACHE" && Array.isArray(event.data.urls))
    event.waitUntil(cacheAssets(event.data.urls));
});

async function receiveShare(request) {
  const form = await request.formData();
  const file = form.getAll("media").find((value) => value instanceof File);
  if (file) {
    const cache = await caches.open(SHARE);
    await cache.put(
      SHARED_FILE,
      new Response(file, {
        headers: { "content-type": file.type, "x-file-name": encodeURIComponent(file.name) },
      }),
    );
  }
  return Response.redirect("/editor?shared=1", 303);
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    await put(PAGES, request, response.clone());
    return response;
  } catch (error) {
    const cached =
      (await caches.match(request, { cacheName: PAGES })) ??
      (request.mode === "navigate"
        ? await caches.match(new URL(request.url).pathname, { cacheName: PAGES, ignoreSearch: true })
        : undefined);
    if (cached) return cached;
    throw error;
  }
}

async function fromCache(request) {
  const cached = await caches.match(request, { cacheName: ASSETS });
  if (cached) return cached;
  const response = await fetch(request);
  await put(ASSETS, request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== location.origin) return;
  if (request.method === "POST" && url.pathname === "/share-target") {
    event.respondWith(receiveShare(request));
    return;
  }
  if (request.method !== "GET" || request.headers.has("range")) return;
  event.respondWith(cacheFirst(url) ? fromCache(request) : networkFirst(request));
});
