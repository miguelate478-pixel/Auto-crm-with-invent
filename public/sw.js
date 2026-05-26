// Clima Power CRM — Service Worker
// Handles background push notifications

const CACHE_NAME = "crm-v1";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(clients.claim());
});

// Handle push events from the server
self.addEventListener("push", (event) => {
  if (!event.data) return;

  let data;
  try {
    data = event.data.json();
  } catch {
    data = { title: "Clima Power CRM", body: event.data.text() };
  }

  const options = {
    body: data.body || "",
    icon: "/favicon.ico",
    badge: "/favicon.ico",
    tag: data.tag || "crm-notification",
    renotify: true,
    requireInteraction: data.requireInteraction || false,
    data: { url: data.url || "/" },
    actions: data.actions || [],
  };

  event.waitUntil(
    self.registration.showNotification(data.title || "Clima Power CRM", options)
  );
});

// Handle notification click — open/focus the app
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const url = event.notification.data?.url || "/";

  event.waitUntil(
    clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        // If app is already open, focus it
        for (const client of clientList) {
          if (client.url.includes(self.location.origin) && "focus" in client) {
            client.navigate(url);
            return client.focus();
          }
        }
        // Otherwise open a new window
        if (clients.openWindow) {
          return clients.openWindow(url);
        }
      })
  );
});

// Periodic background sync (if supported)
self.addEventListener("periodicsync", (event) => {
  if (event.tag === "crm-followup-check") {
    event.waitUntil(checkFollowUps());
  }
});

async function checkFollowUps() {
  try {
    const res = await fetch("/api/followups");
    const data = await res.json();
    const overdueCount = data.overdue?.length || 0;

    if (overdueCount > 0) {
      await self.registration.showNotification("Clima Power CRM", {
        body: `Tienes ${overdueCount} seguimiento${overdueCount > 1 ? "s" : ""} vencido${overdueCount > 1 ? "s" : ""}`,
        icon: "/favicon.ico",
        tag: "crm-followup",
        data: { url: "/activities" },
      });
    }
  } catch {
    // Silently fail
  }
}
