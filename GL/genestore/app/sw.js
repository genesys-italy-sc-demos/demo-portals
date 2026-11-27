// Nessuna cache: serve solo a mostrare la notifica di sistema e a riaprire l'app quando la si tocca.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL("./?notifica=ritardo", self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const app = windows.find((w) => w.url.startsWith(self.registration.scope));
    if (app) {
      await app.focus();
      app.postMessage({ type: "notification-open" });
      return;
    }
    await self.clients.openWindow(target);
  })());
});
