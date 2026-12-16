import { registerPush, vapidKey } from "./api";
import { keyToBytes } from "./push";
import type { PushDeps } from "./push";

// Colle sur les API du navigateur (service worker, Notification) : exclu de la
// couverture, la logique est dans push.ts.
export function browserPushDeps(code: string, playerId: string): PushDeps {
  return {
    supported: () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
    vapidKey,
    requestPermission: () => Notification.requestPermission(),
    subscribe: async (key) => {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyToBytes(key) as BufferSource,
      });
      return subscription.endpoint;
    },
    register: (endpoint) => registerPush(code, playerId, endpoint),
  };
}
