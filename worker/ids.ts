// Sans 0/O ni 1/I : un code se lit à voix haute ou se recopie sans ambiguïté.
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generateCode(length = 6): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => CODE_CHARS[byte % CODE_CHARS.length]).join("");
}

export function base64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

// Jeton secret de l'organisateur : 256 bits, rendu une seule fois au client.
export function generateToken(): string {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)));
}

// Seule l'empreinte est stockée : une fuite du stockage ne donne pas la main.
export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
