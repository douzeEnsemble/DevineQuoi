import { GameRoom } from "./gameRoom";
import type { Env as RoomEnv } from "./gameRoom";
import { generateCode, generateToken, hashToken } from "./ids";

export { GameRoom };

interface Env extends RoomEnv {
  CREATE_GAME_RATE_LIMITER: RateLimit;
  READ_GAME_RATE_LIMITER: RateLimit;
  PUSH_RATE_LIMITER: RateLimit;
}

// Le client (GitHub Pages) et le Worker (*.workers.dev) sont deux origines :
// sans ces en-têtes, le navigateur bloque les requêtes JSON avant leur envoi.
// Chaque méthode HTTP réellement utilisée doit figurer dans allow-methods :
// une méthode absente échoue en silence côté navigateur (voir CD-05).
// Sans objet pour la connexion WebSocket, qui n'est jamais soumise au CORS.
const CORS_HEADERS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: CORS_HEADERS });
}

const GAME_PATH = /^\/api\/games\/([A-Za-z0-9]{4,10})(\/ws|\/push)?$/;

// Pas d'authentification sur ces routes : la limitation de débit par IP est
// le seul frein (SEC-06). L'en-tête CF-Connecting-IP n'existe qu'une fois
// passé par le réseau Cloudflare ; sans lui, pas de limite (jamais de clé de
// repli commune, qui bloquerait tout le monde à la première rafale).
async function limited(limiter: RateLimit, request: Request): Promise<boolean> {
  const ip = request.headers.get("CF-Connecting-IP");
  return ip !== null && !(await limiter.limit({ key: ip })).success;
}

async function createGame(request: Request, env: Env): Promise<Response> {
  if (await limited(env.CREATE_GAME_RATE_LIMITER, request)) return json({ error: "rate_limited" }, 429);
  // `questions` et `navigation` : copie d'une partie existante, validées par le réducteur.
  const body = await request.json<{ title?: string; questions?: unknown; navigation?: unknown }>().catch(() => ({}) as { title?: string; questions?: unknown; navigation?: unknown });
  const adminToken = generateToken();
  const adminHash = await hashToken(adminToken);
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateCode();
    const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(code));
    const res = await stub.fetch("https://game.internal/init", {
      method: "POST",
      body: JSON.stringify({ code, title: body.title, adminHash, questions: body.questions, navigation: body.navigation }),
    });
    if (res.ok) return json({ code, adminToken }, 201);
    // 409 : code déjà pris, on en tire un autre. Autre échec : titre invalide.
    if (res.status !== 409) return json({ error: "invalid" }, 400);
  }
  return json({ error: "unavailable" }, 503);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });

    if (url.pathname === "/api/games" && request.method === "POST") return createGame(request, env);

    // Clé publique VAPID, nécessaire au navigateur pour s'abonner au push.
    if (url.pathname === "/api/vapid-key" && request.method === "GET") {
      return env.VAPID_PUBLIC_KEY ? json({ key: env.VAPID_PUBLIC_KEY }) : json({ error: "not found" }, 404);
    }

    const match = url.pathname.match(GAME_PATH);
    if (match) {
      const isPush = match[2] === "/push";
      const limiter = isPush ? env.PUSH_RATE_LIMITER : env.READ_GAME_RATE_LIMITER;
      if (await limited(limiter, request)) return json({ error: "rate_limited" }, 429);
      const stub = env.GAME_ROOM.get(env.GAME_ROOM.idFromName(match[1].toUpperCase()));
      if (match[2] === "/ws") return stub.fetch(request);
      if (isPush && request.method === "POST") {
        const res = await stub.fetch("https://game.internal/push", { method: "POST", body: await request.text() });
        return new Response(res.body, { status: res.status, headers: CORS_HEADERS });
      }
      if (!isPush && request.method === "GET") {
        const res = await stub.fetch("https://game.internal/exists");
        return new Response(res.body, { status: res.status, headers: { "content-type": "application/json", ...CORS_HEADERS } });
      }
    }

    return json({ error: "not found" }, 404);
  },
} satisfies ExportedHandler<Env>;
