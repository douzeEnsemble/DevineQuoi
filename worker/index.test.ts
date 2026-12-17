import { describe, expect, it, vi } from "vitest";
import worker from "./index";

type Handler = (request: Request) => Promise<Response>;

function makeEnv(options: { room?: Handler; limitOk?: boolean; vapid?: string } = {}) {
  const room = vi.fn<Handler>(options.room ?? (async () => Response.json({ ok: true })));
  const limit = vi.fn(async () => ({ success: options.limitOk ?? true }));
  const limiter = () => ({ limit }) as unknown as RateLimit;
  const names: string[] = [];
  return {
    room,
    limit,
    names,
    env: {
      GAME_ROOM: {
        idFromName: (name: string) => {
          names.push(name);
          return name;
        },
        get: () => ({ fetch: (input: Request | string, init?: RequestInit) => room(input instanceof Request ? input : new Request(input, init)) }),
      },
      CREATE_GAME_RATE_LIMITER: limiter(),
      READ_GAME_RATE_LIMITER: limiter(),
      PUSH_RATE_LIMITER: limiter(),
      VAPID_PUBLIC_KEY: options.vapid,
    } as never,
  };
}

const call = (env: never, path: string, init?: RequestInit & { ip?: string }) =>
  worker.fetch(new Request(`https://w.test${path}`, { ...init, headers: { ...(init?.ip ? { "CF-Connecting-IP": init.ip } : {}), ...(init?.headers as object) } }), env);

describe("CORS", () => {
  it("répond au pré-vol avec toutes les méthodes utilisées", async () => {
    const { env } = makeEnv();
    const res = await call(env, "/api/games", { method: "OPTIONS" });
    expect(res.status).toBe(204);
    expect(Object.fromEntries(res.headers)).toEqual({
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
    });
  });

  it("ajoute les en-têtes CORS aux réponses JSON", async () => {
    const { env } = makeEnv();
    const res = await call(env, "/api/inconnue");
    expect(res.status).toBe(404);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(await res.json()).toEqual({ error: "not found" });
  });
});

describe("POST /api/games", () => {
  it("crée la partie et rend le code et le jeton d'organisateur", async () => {
    const { env, room } = makeEnv({ room: async () => Response.json({ ok: true }) });
    const res = await call(env, "/api/games", { method: "POST", body: JSON.stringify({ title: "Rallye" }) });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { code: string; adminToken: string };
    expect(body.code).toMatch(/^[A-Z2-9]{6}$/);
    expect(body.adminToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const init = room.mock.calls[0][0];
    expect(init.url).toBe("https://game.internal/init");
    expect(init.method).toBe("POST");
    const sent = (await init.json()) as { code: string; title: string; adminHash: string };
    expect(sent.code).toBe(body.code);
    expect(sent.title).toBe("Rallye");
    expect(sent.adminHash).toMatch(/^[0-9a-f]{64}$/);
    expect(sent.adminHash).not.toContain(body.adminToken);
  });

  it("transmet les questions et la navigation d'une partie copiée, telles quelles", async () => {
    const { env, room } = makeEnv({ room: async () => Response.json({ ok: true }) });
    const questions = [{ id: "q1abcd", text: "Quoi ?", kind: "quiz", answers: ["A", "B"], correct: 1, shuffle: false, place: "" }];
    await call(env, "/api/games", { method: "POST", body: JSON.stringify({ title: "Copie", questions, navigation: false }) });
    const sent = (await room.mock.calls[0][0].json()) as { questions: unknown; navigation: unknown };
    expect([sent.questions, sent.navigation]).toEqual([questions, false]);
  });

  it("retente avec un autre code quand il est déjà pris", async () => {
    let calls = 0;
    const { env, room } = makeEnv({ room: async () => (++calls < 3 ? Response.json({}, { status: 409 }) : Response.json({ ok: true })) });
    const res = await call(env, "/api/games", { method: "POST", body: "{}" });
    expect(res.status).toBe(201);
    expect(room).toHaveBeenCalledTimes(3);
  });

  it("abandonne après cinq codes déjà pris", async () => {
    const { env, room } = makeEnv({ room: async () => Response.json({}, { status: 409 }) });
    const res = await call(env, "/api/games", { method: "POST", body: "{}" });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "unavailable" });
    expect(room).toHaveBeenCalledTimes(5);
  });

  it("rend 400 pour un titre refusé, sans réessayer", async () => {
    const { env, room } = makeEnv({ room: async () => Response.json({}, { status: 400 }) });
    const res = await call(env, "/api/games", { method: "POST", body: "pas du json" });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "invalid" });
    expect(room).toHaveBeenCalledTimes(1);
  });

  it("limite le débit par IP, et seulement avec une IP", async () => {
    const limited = makeEnv({ limitOk: false });
    const res = await call(limited.env, "/api/games", { method: "POST", body: "{}", ip: "1.2.3.4" });
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: "rate_limited" });
    expect(limited.limit).toHaveBeenCalledWith({ key: "1.2.3.4" });
    expect(limited.room).not.toHaveBeenCalled();

    const noIp = makeEnv({ limitOk: false });
    expect((await call(noIp.env, "/api/games", { method: "POST", body: "{}" })).status).toBe(201);
    expect(noIp.limit).not.toHaveBeenCalled();
  });
});

describe("GET /api/vapid-key", () => {
  it("rend la clé publique si elle est configurée", async () => {
    const res = await call(makeEnv({ vapid: "CLE" }).env, "/api/vapid-key");
    expect(await res.json()).toEqual({ key: "CLE" });
  });

  it("rend 404 sinon", async () => {
    const res = await call(makeEnv().env, "/api/vapid-key");
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "not found" });
  });

  it("ne répond qu'en GET", async () => {
    expect((await call(makeEnv({ vapid: "CLE" }).env, "/api/vapid-key", { method: "POST" })).status).toBe(404);
  });
});

describe("routes d'une partie", () => {
  it("transmet la connexion WebSocket telle quelle, avec le code en majuscules", async () => {
    const { env, room, names } = makeEnv({ room: async () => new Response("ws") });
    const res = await call(env, "/api/games/abc123/ws", { headers: { Upgrade: "websocket" } });
    expect(await res.text()).toBe("ws");
    expect(names).toEqual(["ABC123"]);
    expect(room.mock.calls[0][0].headers.get("Upgrade")).toBe("websocket");
  });

  it("dit si la partie existe", async () => {
    const { env, room } = makeEnv({ room: async () => Response.json({ title: "Rallye", started: false }) });
    const res = await call(env, "/api/games/ABC123");
    expect(await res.json()).toEqual({ title: "Rallye", started: false });
    expect(res.headers.get("content-type")).toContain("application/json");
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    expect(room.mock.calls[0][0].url).toBe("https://game.internal/exists");
  });

  it("rend le 404 d'une partie inconnue", async () => {
    const { env } = makeEnv({ room: async () => Response.json({}, { status: 404 }) });
    expect((await call(env, "/api/games/ABC123")).status).toBe(404);
  });

  it("transmet l'abonnement push et rend la réponse du salon", async () => {
    const { env, room } = makeEnv({ room: async () => new Response(null, { status: 204 }) });
    const res = await call(env, "/api/games/ABC123/push", { method: "POST", body: '{"playerId":"p"}' });
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    const forwarded = room.mock.calls[0][0];
    expect(forwarded.url).toBe("https://game.internal/push");
    expect(forwarded.method).toBe("POST");
    expect(await forwarded.text()).toBe('{"playerId":"p"}');
  });

  it("limite le push et la lecture chacun avec son limiteur", async () => {
    for (const [path, method] of [["/api/games/ABC123/push", "POST"], ["/api/games/ABC123", "GET"], ["/api/games/ABC123/ws", "GET"]]) {
      const { env, room } = makeEnv({ limitOk: false });
      const res = await call(env, path, { method, body: method === "POST" ? "{}" : undefined, ip: "9.9.9.9" });
      expect(res.status).toBe(429);
      expect(await res.json()).toEqual({ error: "rate_limited" });
      expect(room).not.toHaveBeenCalled();
    }
  });

  it("refuse les mauvaises méthodes et les codes mal formés", async () => {
    const { env, room } = makeEnv();
    expect((await call(env, "/api/games/ABC123", { method: "POST", body: "{}" })).status).toBe(404);
    expect((await call(env, "/api/games/ABC123/push")).status).toBe(404);
    expect((await call(env, "/api/games/AB")).status).toBe(404);
    expect((await call(env, "/prefixe/api/games/ABC123")).status).toBe(404);
    expect((await call(env, "/api/games/ABC123/autre")).status).toBe(404);
    expect((await call(env, "/api/games")).status).toBe(404);
    expect(room).not.toHaveBeenCalled();
  });
});
