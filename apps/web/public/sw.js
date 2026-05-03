self.addEventListener("push", (event) => {
  let payload = {};

  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }

  const title = payload.title || "Babble";

  const options = {
    body: payload.body || "New notification",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: {
      url: payload.url || "/chats",
      chatId: payload.chatId,
      callId: payload.callId,
      callType: payload.callType,
      fromUserId: payload.fromUserId,
      fromUserName: payload.fromUserName,
    },
    requireInteraction: Boolean(payload.callId),
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const target = new URL(
    event.notification.data?.url || "/chats",
    self.location.origin,
  );

  const data = event.notification.data || {};

  if (data.callId) {
    target.searchParams.set("incomingCall", "1");
    target.searchParams.set("callId", data.callId);
  }

  if (data.chatId) {
    target.searchParams.set("chatId", data.chatId);
  }

  if (data.callType) {
    target.searchParams.set("callType", data.callType);
  }

  if (data.fromUserId) {
    target.searchParams.set("fromUserId", data.fromUserId);
  }

  if (data.fromUserName) {
    target.searchParams.set("fromUserName", data.fromUserName);
  }

  const targetUrl = target.href;

  event.waitUntil(
    clients
      .matchAll({
        type: "window",
        includeUncontrolled: true,
      })
      .then((clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }

        return clients.openWindow(targetUrl);
      }),
  );
});