import type { AdminView, ClientMessage, ErrorCode, GameState, PlayerView } from "../shared/types";
import { hashToken } from "./ids";
import { isAdminMessage } from "./reducer";
import { adminView, playerView } from "./view";

// Qui est au bout d'une connexion WebSocket : posé par le « hello », conservé
// avec la connexion (serializeAttachment) pendant l'hibernation du Durable Object.
export interface Attachment {
  admin: boolean;
  playerId: string | null;
}

const MAX_MESSAGE_LENGTH = 4096;

export function parseJson(raw: unknown): unknown {
  if (typeof raw !== "string" || raw.length > MAX_MESSAGE_LENGTH) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Object(value) === value;
}

// Le « hello » : jeton d'organisateur (comparé à son empreinte) et/ou
// identifiant de joueur. Un jeton faux n'est pas une erreur : la connexion
// reste celle d'un joueur ou d'un spectateur.
export async function parseHello(value: unknown, adminHash: string): Promise<Attachment | null> {
  if (!isRecord(value) || value.type !== "hello") return null;
  const admin = typeof value.adminToken === "string" && (await hashToken(value.adminToken)) === adminHash;
  const playerId = typeof value.playerId === "string" ? value.playerId : null;
  return { admin, playerId };
}

// Verrouille un message à l'identité de la connexion : seul l'organisateur
// envoie ses messages, et un joueur ne parle qu'en son nom (le playerId du
// message est écrasé par celui de la connexion).
export function authorize(attachment: Attachment, value: unknown): ClientMessage | ErrorCode {
  if (!isRecord(value) || typeof value.type !== "string") return "invalid";
  const msg = value as unknown as ClientMessage;
  if (isAdminMessage(msg)) return attachment.admin ? msg : "forbidden";
  if (attachment.playerId === null) return "unknown_player";
  return { ...msg, playerId: attachment.playerId } as ClientMessage;
}

export function viewFor(state: GameState, attachment: Attachment): PlayerView | AdminView {
  return attachment.admin ? adminView(state) : playerView(state, attachment.playerId);
}
