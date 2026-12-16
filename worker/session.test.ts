import { describe, expect, it } from "vitest";
import { hashToken } from "./ids";
import { createGame } from "./reducer";
import { authorize, parseHello, parseJson, viewFor } from "./session";

describe("parseJson", () => {
  it("lit un JSON texte", () => {
    expect(parseJson('{"a":1}')).toEqual({ a: 1 });
  });

  it("rend null pour un JSON invalide, un binaire ou un message trop long", () => {
    expect(parseJson("{pas du json")).toBeNull();
    expect(parseJson(new ArrayBuffer(2))).toBeNull();
    // Un objet non texte n'est jamais interprété, même si sa conversion en texte serait du JSON.
    expect(parseJson({ length: 1, toString: () => '{"a":1}' })).toBeNull();
    expect(parseJson(`"${"x".repeat(4094)}"`)).toBe("x".repeat(4094));
    expect(parseJson(`"${"x".repeat(4095)}"`)).toBeNull();
  });
});

describe("parseHello", () => {
  it("reconnaît l'organisateur à son jeton", async () => {
    const adminHash = await hashToken("secret");
    expect(await parseHello({ type: "hello", adminToken: "secret" }, adminHash)).toEqual({ admin: true, playerId: null });
  });

  it("garde l'identifiant du joueur", async () => {
    expect(await parseHello({ type: "hello", playerId: "p1" }, "h")).toEqual({ admin: false, playerId: "p1" });
  });

  it("n'accorde rien pour un mauvais jeton, mais garde la connexion", async () => {
    const adminHash = await hashToken("secret");
    expect(await parseHello({ type: "hello", adminToken: "faux", playerId: "p1" }, adminHash)).toEqual({ admin: false, playerId: "p1" });
    expect(await parseHello({ type: "hello", adminToken: 12 }, adminHash)).toEqual({ admin: false, playerId: null });
    expect(await parseHello({ type: "hello", adminToken: 12 }, await hashToken("12"))).toEqual({ admin: false, playerId: null });
  });

  it("refuse autre chose qu'un hello", async () => {
    expect(await parseHello(null, "h")).toBeNull();
    expect(await parseHello("hello", "h")).toBeNull();
    expect(await parseHello({ type: "start" }, "h")).toBeNull();
    expect(await parseHello({ playerId: "p1" }, "h")).toBeNull();
    expect(await parseHello({ type: "hello", playerId: 3 }, "h")).toEqual({ admin: false, playerId: null });
  });
});

describe("authorize", () => {
  const admin = { admin: true, playerId: null };
  const player = { admin: false, playerId: "p1" };

  it("laisse passer l'organisateur", () => {
    expect(authorize(admin, { type: "start" })).toEqual({ type: "start" });
  });

  it("refuse les messages d'organisateur à un joueur", () => {
    expect(authorize(player, { type: "start" })).toBe("forbidden");
    expect(authorize(player, { type: "kickPlayer", name: "a" })).toBe("forbidden");
  });

  it("écrase le playerId du message par celui de la connexion", () => {
    expect(authorize(player, { type: "answer", playerId: "autre", questionId: "q", choice: 1 })).toEqual({
      type: "answer",
      playerId: "p1",
      questionId: "q",
      choice: 1,
    });
    expect(authorize(player, { type: "join", name: "Léa" })).toEqual({ type: "join", playerId: "p1", name: "Léa" });
  });

  it("refuse un message de joueur sans identité", () => {
    expect(authorize(admin, { type: "join", name: "a" })).toBe("unknown_player");
  });

  it("refuse ce qui n'est pas un message", () => {
    expect(authorize(admin, null)).toBe("invalid");
    expect(authorize(admin, "start")).toBe("invalid");
    expect(authorize(admin, { type: 3 })).toBe("invalid");
    expect(authorize(admin, {})).toBe("invalid");
  });
});

describe("viewFor", () => {
  it("rend la vue de l'organisateur ou celle du joueur", () => {
    const state = createGame("abc123", "Rallye")!;
    expect(viewFor(state, { admin: true, playerId: "p1" })).toHaveProperty("leaderboardOpen", false);
    expect(viewFor(state, { admin: false, playerId: "p1" })).toHaveProperty("me", null);
  });
});
