import { DurableObject } from "cloudflare:workers";
import { GAME_GONE_CLOSE_CODE } from "../shared/types";
import type { ErrorCode, GameState, ServerMessage } from "../shared/types";
import { applyMessage, createGame, resolveId } from "./reducer";
import { notifyAll, parseEndpoint } from "./push";
import type { Vapid } from "./push";
import { authorize, parseHello, parseJson, viewFor } from "./session";
import type { Attachment } from "./session";

// Coque fine autour du réducteur (toute la logique est dans reducer.ts,
// view.ts, session.ts et push.ts, testés à 100 %) : stockage, WebSocket en
// hibernation, push et alarme de rétention. Exercée par l'e2e.
export interface Env {
  GAME_ROOM: DurableObjectNamespace<GameRoom>;
  VAPID_PUBLIC_KEY?: string;
  VAPID_PRIVATE_JWK?: string;
}

interface Meta {
  adminHash: string;
  // playerId → adresse de push
  pushes: Record<string, string>;
}

const RETENTION_MS = 30 * 24 * 3600 * 1000;
const VAPID_SUBJECT = "https://devinequoi.douzeensemble.app";

export class GameRoom extends DurableObject<Env> {
  private game: GameState | null = null;
  private meta: Meta | null = null;
  private loaded = false;

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    this.game = (await this.ctx.storage.get<GameState>("game")) ?? null;
    this.meta = (await this.ctx.storage.get<Meta>("meta")) ?? null;
    this.loaded = true;
  }

  async fetch(request: Request): Promise<Response> {
    await this.ensureLoaded();
    const { pathname } = new URL(request.url);

    if (request.headers.get("Upgrade") === "websocket") {
      if (!this.game) return new Response("not found", { status: 404 });
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.ctx.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    if (pathname === "/init" && request.method === "POST") {
      const body = await request.json<{ code: string; title: string; adminHash: string; questions?: unknown; navigation?: unknown }>();
      const game = createGame(body.code, body.title, { questions: body.questions, navigation: body.navigation });
      if (this.game) return Response.json({ error: "taken" }, { status: 409 });
      if (!game) return Response.json({ error: "invalid" }, { status: 400 });
      this.game = game;
      this.meta = { adminHash: body.adminHash, pushes: {} };
      await this.persist();
      return Response.json({ ok: true });
    }

    if (!this.game) return Response.json({ error: "not found" }, { status: 404 });

    if (pathname === "/exists") {
      return Response.json({ title: this.game.title, started: this.game.started });
    }

    if (pathname === "/push" && request.method === "POST") {
      const body = await request.json<{ playerId?: string; endpoint?: string }>().catch(() => ({}) as { playerId?: string; endpoint?: string });
      const endpoint = parseEndpoint(body.endpoint);
      const player = this.game.players.find((candidate) => candidate.id === resolveId(this.game!, body.playerId ?? null));
      if (!endpoint || !player) return Response.json({ error: "invalid" }, { status: 400 });
      this.meta!.pushes[player.id] = endpoint;
      await this.persist();
      return new Response(null, { status: 204 });
    }

    return Response.json({ error: "not found" }, { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    await this.ensureLoaded();
    if (!this.game) return;
    const value = parseJson(message);
    const attachment = ws.deserializeAttachment() as Attachment | null;

    if (!attachment) {
      const hello = await parseHello(value, this.meta!.adminHash);
      if (!hello) return this.sendError(ws, "invalid");
      ws.serializeAttachment(hello);
      ws.send(JSON.stringify({ type: "state", view: viewFor(this.game, hello) } satisfies ServerMessage));
      return;
    }

    const msg = authorize(attachment, value);
    if (typeof msg === "string") return this.sendError(ws, msg);
    if (msg.type === "deleteGame") return this.erase();
    const result = applyMessage(this.game, msg);
    if (!result.ok) return this.sendError(ws, result.error);
    await this.persist();
    this.broadcast();
    if (result.revealed.length > 0) this.ctx.waitUntil(this.pushRevealed());
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    try {
      ws.close();
    } catch {
      // déjà fermée
    }
  }

  async webSocketError(): Promise<void> {}

  // Rétention : la partie disparaît 30 jours après la dernière activité.
  async alarm(): Promise<void> {
    await this.erase();
  }

  // Suppression, par l'organisateur ou par la rétention : les connexions apprennent que la partie n'existe plus.
  private async erase(): Promise<void> {
    for (const ws of this.ctx.getWebSockets()) ws.close(GAME_GONE_CLOSE_CODE, "partie supprimée");
    await this.ctx.storage.deleteAll();
    this.game = null;
    this.meta = null;
  }

  private sendError(ws: WebSocket, error: ErrorCode): void {
    ws.send(JSON.stringify({ type: "error", error } satisfies ServerMessage));
  }

  private broadcast(): void {
    for (const ws of this.ctx.getWebSockets()) {
      const attachment = ws.deserializeAttachment() as Attachment | null;
      if (!attachment) continue;
      try {
        ws.send(JSON.stringify({ type: "state", view: viewFor(this.game!, attachment) } satisfies ServerMessage));
      } catch {
        // connexion morte : l'hibernation la nettoie
      }
    }
  }

  private async pushRevealed(): Promise<void> {
    const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_JWK } = this.env;
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_JWK || !this.meta) return;
    const vapid: Vapid = { publicKey: VAPID_PUBLIC_KEY, privateJwk: JSON.parse(VAPID_PRIVATE_JWK), subject: VAPID_SUBJECT };
    const gone = await notifyAll(this.meta.pushes, vapid, fetch, Date.now());
    if (gone.length === 0) return;
    for (const playerId of gone) delete this.meta.pushes[playerId];
    await this.persist();
  }

  private async persist(): Promise<void> {
    await this.ctx.storage.put({ game: this.game, meta: this.meta });
    await this.ctx.storage.setAlarm(Date.now() + RETENTION_MS);
  }
}
