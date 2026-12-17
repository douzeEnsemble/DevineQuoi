import { afterEach, describe, expect, it, vi } from "vitest";
import { createGame, gameTitle, registerPush, vapidKey } from "./api";

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);
afterEach(() => fetchMock.mockReset());

const reply = (status: number, body: unknown = {}) => fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe("createGame", () => {
  it("envoie le titre et rend la partie créée", async () => {
    reply(201, { code: "ABC123", adminToken: "tok" });
    expect(await createGame("Rallye")).toEqual({ ok: true, game: { code: "ABC123", adminToken: "tok" } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://127.0.0.1:8787/api/games");
    expect(init).toEqual({ method: "POST", headers: { "content-type": "application/json" }, body: '{"title":"Rallye"}' });
  });

  it("joint les questions et la navigation d'une partie copiée", async () => {
    reply(201, { code: "ABC123", adminToken: "tok" });
    const questions = [{ id: "q1abcd", text: "Quoi ?", kind: "quiz" as const, answers: ["A", "B"], correct: 1, shuffle: false, place: "" }];
    await createGame("Copie", { questions, navigation: false });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ title: "Copie", questions, navigation: false });
  });

  it("distingue limite de débit, refus et réseau", async () => {
    reply(429);
    expect(await createGame("x")).toEqual({ ok: false, error: "rate_limited" });
    reply(400);
    expect(await createGame("x")).toEqual({ ok: false, error: "invalid" });
    reply(503);
    expect(await createGame("x")).toEqual({ ok: false, error: "invalid" });
    fetchMock.mockRejectedValue(new Error("réseau"));
    expect(await createGame("x")).toEqual({ ok: false, error: "network" });
  });
});

describe("gameTitle", () => {
  it("rend le titre d'une partie qui existe", async () => {
    reply(200, { title: "Rallye", started: true });
    expect(await gameTitle("ABC123")).toBe("Rallye");
    expect(fetchMock.mock.calls[0][0]).toBe("http://127.0.0.1:8787/api/games/ABC123");
  });

  it("rend null pour une partie inconnue ou un réseau en panne", async () => {
    reply(404);
    expect(await gameTitle("ABC123")).toBeNull();
    fetchMock.mockRejectedValue(new Error("réseau"));
    expect(await gameTitle("ABC123")).toBeNull();
  });
});

describe("vapidKey", () => {
  it("rend la clé, ou null si absente ou réseau en panne", async () => {
    reply(200, { key: "CLE" });
    expect(await vapidKey()).toBe("CLE");
    expect(fetchMock.mock.calls[0][0]).toBe("http://127.0.0.1:8787/api/vapid-key");
    reply(404);
    expect(await vapidKey()).toBeNull();
    fetchMock.mockRejectedValue(new Error("réseau"));
    expect(await vapidKey()).toBeNull();
  });
});

describe("registerPush", () => {
  it("envoie l'adresse du service de push pour ce joueur", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await registerPush("ABC123", "p1", "https://fcm.googleapis.com/x")).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://127.0.0.1:8787/api/games/ABC123/push");
    expect(init).toEqual({
      method: "POST",
      headers: { "content-type": "application/json" },
      body: '{"playerId":"p1","endpoint":"https://fcm.googleapis.com/x"}',
    });
  });

  it("rend false sur un refus ou une panne", async () => {
    reply(400);
    expect(await registerPush("A", "p", "e")).toBe(false);
    fetchMock.mockRejectedValue(new Error("réseau"));
    expect(await registerPush("A", "p", "e")).toBe(false);
  });
});
