/* global self */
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
    typeof payload?.title === "string" && payload.title.trim()
      ? payload.title
      : "OnlyBins";
  const body =
    typeof payload?.body === "string"
      ? payload.body
      : "Open OnlyBins for the latest.";

  const url = notificationUrl(payload?.path);
  const destination = new URL(url);
  const bin = /^\/bin\/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i.exec(
    destination.pathname,
  );

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon-192.png",
      ...(bin
        ? {
            image: new URL(
              `/api/public/bin-photo/${bin[1]}?size=thumbnail`,
              self.location.origin,
            ).href,
          }
        : {}),
      data: { url },
    }),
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
