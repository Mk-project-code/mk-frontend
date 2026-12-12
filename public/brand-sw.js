// Service worker for the brand portal's real Web Push (see
// lib/useBrandPush.js for the subscribe flow, mk-backend/app/push.py for
// the send side). Scoped to /brand/ only (see the register() call's
// {scope: "/brand/"}) - this app has no other push use yet, so there's no
// reason for this worker to intercept anything outside the brand portal.

self.addEventListener("push", (event) => {
  if (!event.data) return;
  let payload;
  try {
    payload = event.data.json();
  } catch {
    return;
  }
  const { title, body } = payload;
  if (!title) return;

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/mk-logo.svg",
      badge: "/mk-logo.svg",
      data: { url: "/brand/notifications" },
    })
  );
});

// Clicking the OS-level notification focuses an already-open brand portal
// tab if one exists, otherwise opens a new one - standard Push API
// pattern, not specific to this app.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "/brand/notifications";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes("/brand") && "focus" in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
