import { describe, expect, it, vi } from "vitest";
import { enableNotifications, keyToBytes, PUSH_MESSAGES } from "./push";
import type { PushDeps } from "./push";

function deps(over: Partial<PushDeps> = {}): PushDeps {
  return {
    supported: () => true,
    vapidKey: async () => "CLE",
    requestPermission: async () => "granted",
    subscribe: async () => "https://fcm.googleapis.com/x",
    register: async () => true,
    ...over,
  };
}

describe("enableNotifications", () => {
  it("abonne le navigateur et enregistre son adresse", async () => {
    const subscribe = vi.fn(async () => "https://fcm.googleapis.com/x");
    const register = vi.fn(async () => true);
    expect(await enableNotifications(deps({ subscribe, register }))).toBe("enabled");
    expect(subscribe).toHaveBeenCalledExactlyOnceWith("CLE");
    expect(register).toHaveBeenCalledExactlyOnceWith("https://fcm.googleapis.com/x");
  });

  it("s'arrête si le navigateur ne sait pas faire", async () => {
    const vapidKey = vi.fn(async () => "CLE");
    expect(await enableNotifications(deps({ supported: () => false, vapidKey }))).toBe("unsupported");
    expect(vapidKey).not.toHaveBeenCalled();
  });

  it("ne demande pas la permission si le serveur n'envoie pas de push", async () => {
    const requestPermission = vi.fn(async () => "granted" as const);
    expect(await enableNotifications(deps({ vapidKey: async () => null, requestPermission }))).toBe("unsupported");
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it("respecte un refus ou un report de la permission", async () => {
    const subscribe = vi.fn(async () => "e");
    expect(await enableNotifications(deps({ requestPermission: async () => "denied", subscribe }))).toBe("denied");
    expect(await enableNotifications(deps({ requestPermission: async () => "default", subscribe }))).toBe("denied");
    expect(subscribe).not.toHaveBeenCalled();
  });

  it("échoue proprement si l'enregistrement ou le navigateur échoue", async () => {
    expect(await enableNotifications(deps({ register: async () => false }))).toBe("failed");
    expect(await enableNotifications(deps({ subscribe: async () => Promise.reject(new Error("x")) }))).toBe("failed");
    expect(await enableNotifications(deps({ vapidKey: async () => Promise.reject(new Error("x")) }))).toBe("failed");
  });
});

describe("PUSH_MESSAGES", () => {
  it("a un message pour chaque issue", () => {
    expect(Object.keys(PUSH_MESSAGES).sort()).toEqual(["denied", "enabled", "failed", "unsupported"]);
    expect(PUSH_MESSAGES.enabled).toBe("C'est noté : tu seras prévenu quand un résultat sera dévoilé.");
    expect(PUSH_MESSAGES.denied).toContain("refusées");
    expect(PUSH_MESSAGES.unsupported).toContain("iPhone");
    expect(PUSH_MESSAGES.failed).toContain("Impossible");
  });
});

describe("keyToBytes", () => {
  it("décode le base64url en octets", () => {
    expect(Array.from(keyToBytes("-_--"))).toEqual([251, 255, 190]);
    expect(Array.from(keyToBytes("AQI"))).toEqual([1, 2]);
    expect(Array.from(keyToBytes("Pz8_Pj4-"))).toEqual([63, 63, 63, 62, 62, 62]);
  });
});
