// Shows dose reminders. It never stores pages or data.
self.addEventListener("push", (event) => {
  const { title, body, tag } = event.data.json();
  event.waitUntil(self.registration.showNotification(title, { body, tag, renotify: true, icon: "/icon-192.png" }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((open) => {
      const existing = open.find((c) => new URL(c.url).pathname === "/dashboard");
      return existing ? existing.focus() : self.clients.openWindow("/dashboard");
    })
  );
});
