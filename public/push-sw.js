// Importé par le service worker généré (vite.config.ts, workbox.importScripts).
// Les notifications n'ont pas de contenu : le serveur envoie un signal vide, et
// ce message générique ne révèle rien (ni la question ni la réponse).
self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("DevineQuoi", {
      body: "Un résultat vient d'être dévoilé.",
      icon: "/icon-192.png",
      tag: "devinequoi-result",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if ("focus" in client) return client.focus();
      }
      return self.clients.openWindow("/");
    }),
  );
});
