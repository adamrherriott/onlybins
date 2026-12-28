/* global self */
// This worker handles push only: no fetch handler or application cache. Activate
// updated notification code without forcing users to close every open app window.
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

function notificationUrl(path) {
  const fallback = new URL("/", self.location.origin);

  try {
    const url = new URL(path || "/", fallback);
    return url.origin === fallback.origin ? url.href : fallback.href;
  } catch {
    return fallback.href;
  }
}

self.addEventListener("push", (event) => {
  let payload;
  try {
    payload = event.data?.json();
  } catch {
    payload = null;
  }

  const title =
    typeof payload?.title === "string" && payload.title.trim() ? payload.title : "OnlyBins";
  const body = typeof payload?.body === "string" ? payload.body : "Open OnlyBins for the latest.";

  const url = notificationUrl(payload?.path);
  const destination = new URL(url);
  const bin = /^\/bin\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i.exec(destination.pathname);

  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
  const receipt = uuid.test(payload?.receipt || "") ? payload.receipt : null;
  const tag = receipt && uuid.test(payload?.notificationId || "") ? payload.notificationId : null;
  function acknowledge(displayed) {
    if (!receipt) return Promise.resolve();
    return fetch(new URL("/api/public/push-receipt", self.location.origin), {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: receipt, displayed }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined);
  }
  const showing = self.registration.showNotification(title, {
    body,
    ...(tag ? { tag, renotify: false } : {}),
    icon: "/icon-192.png",
    ...(bin
      ? {
          image: new URL(`/api/public/bin-photo/${bin[1]}?size=thumbnail`, self.location.origin)
            .href,
        }
      : {}),
    data: { url },
  });
  event.waitUntil(
    Promise.all([acknowledge(false), Promise.resolve(showing).then(() => acknowledge(true))]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = notificationUrl(event.notification.data?.url);

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const existing = windows.find((client) => client.url === url);
      return existing ? existing.focus() : self.clients.openWindow(url);
    })(),
  );
});
