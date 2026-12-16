import { base64Url } from "./ids";

// Notifications push sans charge utile : un POST vide signé (VAPID) suffit à
// réveiller le service worker, qui affiche un message générique. Pas de
// chiffrement de contenu, donc pas de clés d'abonnement à stocker : seulement
// l'adresse (endpoint) du service de push du navigateur.

// L'adresse vient du client : le Worker ne la contacte que si elle appartient à
// un service de push connu (sinon, ce serait un moyen de faire envoyer des
// requêtes vers n'importe quel hôte).
const PUSH_HOSTS = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "push.apple.com", "notify.windows.com"];
const MAX_ENDPOINT_LENGTH = 1024;

export function parseEndpoint(value: unknown): string | null {
  if (typeof value !== "string" || value.length > MAX_ENDPOINT_LENGTH) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  const allowed = PUSH_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  return url.protocol === "https:" && allowed ? value : null;
}

export interface Vapid {
  publicKey: string;
  privateJwk: JsonWebKey;
  subject: string;
}

export type PushOutcome = "sent" | "gone" | "failed";
export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

const encoder = new TextEncoder();

const encodeJson = (value: unknown) => base64Url(encoder.encode(JSON.stringify(value)));

async function signJwt(endpoint: string, vapid: Vapid, nowMs: number): Promise<string> {
  const header = encodeJson({ typ: "JWT", alg: "ES256" });
  const payload = encodeJson({
    aud: new URL(endpoint).origin,
    exp: Math.floor(nowMs / 1000) + 12 * 3600,
    sub: vapid.subject,
  });
  const key = await crypto.subtle.importKey("jwk", vapid.privateJwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, encoder.encode(`${header}.${payload}`));
  return `${header}.${payload}.${base64Url(new Uint8Array(signature))}`;
}

export async function sendPush(endpoint: string, vapid: Vapid, send: FetchLike, nowMs: number): Promise<PushOutcome> {
  const jwt = await signJwt(endpoint, vapid, nowMs);
  let response: Response;
  try {
    response = await send(endpoint, {
      method: "POST",
      headers: { authorization: `vapid t=${jwt}, k=${vapid.publicKey}`, ttl: "86400", urgency: "normal" },
    });
  } catch {
    return "failed";
  }
  if (response.status === 404 || response.status === 410) return "gone";
  return response.ok ? "sent" : "failed";
}

// Envoie à chacun ; rend les joueurs dont l'abonnement n'existe plus.
export async function notifyAll(
  endpoints: Record<string, string>,
  vapid: Vapid,
  send: FetchLike,
  nowMs: number,
): Promise<string[]> {
  const entries = Object.entries(endpoints);
  const outcomes = await Promise.all(entries.map(([, endpoint]) => sendPush(endpoint, vapid, send, nowMs)));
  return entries.filter((_, index) => outcomes[index] === "gone").map(([playerId]) => playerId);
}
