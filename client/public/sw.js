const CACHE_VERSION = "baygram-v1";
const PRECACHE = `${CACHE_VERSION}-precache`;
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const IMAGE_CACHE = `${CACHE_VERSION}-cloudinary`;
const CURRENT_CACHES = new Set([PRECACHE, STATIC_CACHE, IMAGE_CACHE]);
const PRECACHE_URLS = [
  "/offline",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/maskable-512.png",
];
const IMAGE_CACHE_LIMIT = 60;

async function precacheAppShell(cache) {
  await cache.addAll(PRECACHE_URLS);
  const offlinePage = await cache.match("/offline");
  if (!offlinePage) throw new Error("The offline page was not precached.");

  const html = await offlinePage.text();
  const assetUrls = Array.from(
    html.matchAll(/(?:src|href)=["']([^"']+)["']/g),
    (match) => match[1],
  )
    .map((asset) => new URL(asset, self.location.origin))
    .filter(
      (asset) =>
        asset.origin === self.location.origin &&
        asset.pathname.startsWith("/_next/static/"),
    );

  await Promise.all(
    assetUrls.map(async (assetUrl) => {
      try {
        const response = await fetch(assetUrl);
        if (response.ok) await cache.put(assetUrl, response);
        else console.warn("Could not precache an app shell asset.", assetUrl.href);
      } catch (error) {
        console.warn("Could not precache an app shell asset.", error);
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PRECACHE).then(precacheAppShell),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter(
              (name) => name.startsWith("baygram-") && !CURRENT_CACHES.has(name),
            )
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

function isExcludedRequest(request, url) {
  return (
    request.method !== "GET" ||
    request.mode === "websocket" ||
    request.headers.get("upgrade")?.toLowerCase() === "websocket" ||
    url.pathname.toLowerCase().includes("/graphql") ||
    url.pathname.toLowerCase().includes("/auth/") ||
    url.pathname.toLowerCase().includes("/socket.io")
  );
}

function isCloudinaryImage(url, request) {
  return (
    request.destination === "image" &&
    (url.hostname === "res.cloudinary.com" ||
      url.hostname.endsWith(".cloudinary.com"))
  );
}

function isStaticAsset(url) {
  return (
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/_next/static/") ||
      url.pathname.startsWith("/icons/") ||
      /\.(?:css|eot|gif|ico|jpe?g|js|png|svg|ttf|webp|woff2?)$/i.test(
        url.pathname,
      ))
  );
}

async function cacheStaticAsset(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (response.ok) {
    try {
      await cache.put(request, response.clone());
    } catch (error) {
      console.warn("Could not cache a static asset.", error);
    }
  }
  return response;
}

function cacheCloudinaryImage(request, event) {
  const revalidate = (async () => {
    const cache = await caches.open(IMAGE_CACHE);
    const response = await fetch(request);
    if (response.ok) {
      try {
        await cache.put(request, response.clone());
        const entries = await cache.keys();
        const excess = entries.slice(
          0,
          Math.max(0, entries.length - IMAGE_CACHE_LIMIT),
        );
        await Promise.all(excess.map((entry) => cache.delete(entry)));
      } catch (error) {
        console.warn("Could not cache a Cloudinary image.", error);
      }
    }
    return response;
  })();
  event.waitUntil(
    revalidate.catch((error) => {
      console.warn("Could not refresh a cached Cloudinary image.", error);
    }),
  );

  return caches.open(IMAGE_CACHE).then((cache) =>
    cache.match(request).then((cached) => cached ?? revalidate),
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (isExcludedRequest(request, url)) return;

  if (request.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(
      fetch(request).catch(async () => {
        const offlinePage = await caches.match("/offline");
        return (
          offlinePage ??
          new Response("You’re offline.", {
            status: 503,
            headers: { "content-type": "text/plain; charset=utf-8" },
          })
        );
      }),
    );
    return;
  }

  if (isCloudinaryImage(url, request)) {
    event.respondWith(cacheCloudinaryImage(request, event));
    return;
  }

  if (isStaticAsset(url)) event.respondWith(cacheStaticAsset(request));
});

self.addEventListener("push", (event) => {
  let payload = {};
  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
        payload = parsed;
      else console.warn("Push payload must be a JSON object.");
    } catch (error) {
      console.warn("Push payload was not valid JSON.", error);
      payload = { body: event.data.text() };
    }
  }

  const title =
    typeof payload.title === "string" && payload.title
      ? payload.title
      : "BayGram";
  const options = {
    body: typeof payload.body === "string" ? payload.body : "",
    icon:
      typeof payload.icon === "string" && payload.icon
        ? payload.icon
        : "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: typeof payload.tag === "string" ? payload.tag : "baygram-notification",
    data: { url: typeof payload.url === "string" ? payload.url : "/" },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      let destination = new URL("/", self.location.origin);
      try {
        const requested = new URL(
          event.notification.data?.url ?? "/",
          self.location.origin,
        );
        if (requested.origin === self.location.origin) destination = requested;
      } catch (error) {
        console.warn("Push notification URL was invalid.", error);
      }

      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const existing = windows.find(
        (client) => new URL(client.url).origin === self.location.origin,
      );
      if (existing) {
        const focused = await existing.navigate(destination.href);
        await (focused ?? existing).focus();
        return;
      }
      await self.clients.openWindow(destination.href);
    })(),
  );
});
