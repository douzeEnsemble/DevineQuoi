import { describe, expect, it, vi } from "vitest";
import { notifyAll, parseEndpoint, sendPush } from "./push";
import type { FetchLike, Vapid } from "./push";

async function makeVapid(): Promise<Vapid> {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const privateJwk = (await crypto.subtle.exportKey("jwk", pair.privateKey)) as JsonWebKey;
  return { publicKey: "cle-publique", privateJwk, subject: "https://exemple.test" };
}

const FCM = "https://fcm.googleapis.com/fcm/send/abc";

const decode = (part: string) => JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));

describe("parseEndpoint", () => {
  it("accepte les services de push connus", () => {
    for (const endpoint of [
      FCM,
      "https://updates.push.services.mozilla.com/wpush/v2/x",
      "https://web.push.apple.com/x",
      "https://push.apple.com/x",
      "https://db5.notify.windows.com/x",
    ]) {
      expect(parseEndpoint(endpoint)).toBe(endpoint);
    }
  });

  it("refuse tout le reste", () => {
    for (const endpoint of [
      "http://fcm.googleapis.com/x",
      "https://exemple.test/x",
      "https://evilfcm.googleapis.com.exemple.test/x",
      "https://notpush.apple.com.exemple.test/x",
      "https://xpush.apple.com/x",
      "pas une url",
      42,
      null,
    ]) {
      expect(parseEndpoint(endpoint)).toBeNull();
    }
  });

  it("limite la longueur", () => {
    const base = "https://fcm.googleapis.com/";
    expect(parseEndpoint(base + "a".repeat(1024 - base.length))).not.toBeNull();
    expect(parseEndpoint(base + "a".repeat(1025 - base.length))).toBeNull();
  });
});

describe("sendPush", () => {
  it("signe un jeton VAPID valable douze heures pour l'origine du service", async () => {
    const vapid = await makeVapid();
    const send = vi.fn<FetchLike>().mockResolvedValue(new Response(null, { status: 201 }));
    const importKey = vi.spyOn(crypto.subtle, "importKey");
    expect(await sendPush(FCM, vapid, send, 1_700_000_000_000)).toBe("sent");
    // La clé privée n'est jamais exportable une fois importée.
    expect(importKey).toHaveBeenCalledWith("jwk", vapid.privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    importKey.mockRestore();
    const [url, init] = send.mock.calls[0];
    expect(url).toBe(FCM);
    expect(init.method).toBe("POST");
    expect(init.body).toBeUndefined();
    const headers = init.headers as Record<string, string>;
    expect(Object.keys(headers).sort()).toEqual(["authorization", "ttl", "urgency"]);
    expect(headers.ttl).toBe("86400");
    expect(headers.urgency).toBe("normal");
    const [, jwt, key] = headers.authorization.match(/^vapid t=(.+), k=(.+)$/)!;
    expect(key).toBe("cle-publique");
    const [header, payload, signature] = jwt.split(".");
    expect(decode(header)).toEqual({ typ: "JWT", alg: "ES256" });
    expect(decode(payload)).toEqual({ aud: "https://fcm.googleapis.com", exp: 1_700_000_000 + 43200, sub: "https://exemple.test" });
    // La signature se vérifie avec la clé publique correspondante.
    const publicJwk = { kty: "EC", crv: "P-256", x: vapid.privateJwk.x, y: vapid.privateJwk.y };
    const verifyKey = await crypto.subtle.importKey("jwk", publicJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    const raw = Uint8Array.from(atob(signature.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
    expect(raw).toHaveLength(64);
    expect(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, verifyKey, raw, new TextEncoder().encode(`${header}.${payload}`))).toBe(true);
  });

  it("distingue abonnement disparu, refus et panne réseau", async () => {
    const vapid = await makeVapid();
    const reply = (status: number) => vi.fn<FetchLike>().mockResolvedValue(new Response(null, { status }));
    expect(await sendPush(FCM, vapid, reply(404), 0)).toBe("gone");
    expect(await sendPush(FCM, vapid, reply(410), 0)).toBe("gone");
    expect(await sendPush(FCM, vapid, reply(429), 0)).toBe("failed");
    expect(await sendPush(FCM, vapid, reply(500), 0)).toBe("failed");
    expect(await sendPush(FCM, vapid, reply(200), 0)).toBe("sent");
    expect(await sendPush(FCM, vapid, vi.fn<FetchLike>().mockRejectedValue(new Error("réseau")), 0)).toBe("failed");
  });
});

describe("notifyAll", () => {
  it("rend les joueurs dont l'abonnement a disparu", async () => {
    const vapid = await makeVapid();
    const send = vi.fn<FetchLike>(async (url) => new Response(null, { status: url.endsWith("/mort") ? 410 : 201 }));
    const gone = await notifyAll(
      { p1: "https://fcm.googleapis.com/vivant", p2: "https://fcm.googleapis.com/mort", p3: "https://fcm.googleapis.com/vivant2" },
      vapid,
      send,
      0,
    );
    expect(gone).toEqual(["p2"]);
    expect(send).toHaveBeenCalledTimes(3);
  });

  it("ne fait rien sans abonné", async () => {
    expect(await notifyAll({}, await makeVapid(), vi.fn<FetchLike>(), 0)).toEqual([]);
  });
});
